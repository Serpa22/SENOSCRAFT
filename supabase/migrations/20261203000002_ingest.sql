-- SENOS · ingesta de eventos del puente y operaciones de administración.
-- La Edge Function `ingest` valida la firma HMAC y llama a ingest_batch() con la clave de servicio.

-- Recalcula los puestos de eliminación: el primero en caer se lleva el número más alto.
create or replace function public.recompute_places(p_edition uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total int;
begin
  select count(*) into v_total from public.edition_players where edition_id = p_edition;
  with ranked as (
    select player_id, row_number() over (order by eliminated_at, player_id) as rn
    from public.edition_players
    where edition_id = p_edition and status = 'eliminated'
  )
  update public.edition_players ep
  set elimination_place = v_total - r.rn + 1
  from ranked r
  where ep.edition_id = p_edition and ep.player_id = r.player_id
    and ep.elimination_place is distinct from v_total - r.rn + 1;

  update public.deaths d
  set place = ep.elimination_place
  from public.edition_players ep
  where d.edition_id = p_edition and ep.edition_id = p_edition and ep.player_id = d.player_id
    and d.is_elimination and not d.reverted and d.place is distinct from ep.elimination_place;
end $$;

-- Si solo queda uno vivo, se proclama ganador (se puede desactivar con el ajuste auto_winner).
create or replace function public.check_winner(p_edition uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_alive int;
  v_total int;
  v_winner uuid;
  v_auto boolean;
begin
  select coalesce((select (value)::boolean from public.settings where key = 'auto_winner'), true) into v_auto;
  select count(*) filter (where status = 'alive'), count(*) into v_alive, v_total
  from public.edition_players where edition_id = p_edition;
  if not v_auto or v_total < 3 or v_alive <> 1 then
    return;
  end if;
  select player_id into v_winner from public.edition_players where edition_id = p_edition and status = 'alive';
  update public.editions set winner_player_id = v_winner, winner_declared_at = p_at
  where id = p_edition and winner_player_id is null;
  if found then
    insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
    values (p_edition, 'winner', v_winner, '{}', p_at, 'winner:' || p_edition)
    on conflict (dedupe_key) do nothing;
  end if;
end $$;

-- Registra una eliminación (primera muerte del jugador en la edición).
create or replace function public.register_death(
  p_edition uuid, p_player uuid, p_at timestamptz, p_key text, p_killer text, p_weapon text,
  p_message_en text, p_message_es text, p_source text, p_dedupe text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ep public.edition_players%rowtype;
  v_starts timestamptz;
  v_place int;
begin
  select * into v_ep from public.edition_players
  where edition_id = p_edition and player_id = p_player for update;
  if not found then
    return false;
  end if;

  if v_ep.status = 'eliminated' then
    -- Ya estaba eliminado: se guarda como dato (una sola vez), pero no cambia nada.
    if exists (select 1 from public.deaths where edition_id = p_edition and player_id = p_player and died_at = p_at) then
      return false;
    end if;
    insert into public.deaths (edition_id, player_id, death_key, killer, weapon, message_en, message_es, died_at,
                               hours_played, is_elimination, source)
    values (p_edition, p_player, p_key, p_killer, p_weapon, p_message_en, p_message_es, p_at,
            round(v_ep.play_time_ticks / 72000.0, 2), false, p_source);
    return false;
  end if;

  select starts_at into v_starts from public.editions where id = p_edition;

  update public.edition_players
  set status = 'eliminated', eliminated_at = p_at, online = false, dimension = null,
      survived_seconds = greatest(0, extract(epoch from (p_at - coalesce(v_starts, p_at)))::bigint)
  where edition_id = p_edition and player_id = p_player;

  insert into public.deaths (edition_id, player_id, death_key, killer, weapon, message_en, message_es, died_at,
                             hours_played, is_elimination, source, confirmed_by_stats)
  values (p_edition, p_player, p_key, p_killer, p_weapon, p_message_en, p_message_es, p_at,
          round(v_ep.play_time_ticks / 72000.0, 2), true, p_source, p_source = 'stats' or v_ep.deaths_stat > 0);

  perform public.recompute_places(p_edition);
  select elimination_place into v_place from public.edition_players
  where edition_id = p_edition and player_id = p_player;

  insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
  values (p_edition, 'death', p_player,
          jsonb_build_object('key', p_key, 'killer', p_killer, 'weapon', p_weapon, 'message_es', p_message_es,
                             'place', v_place, 'source', p_source,
                             'survived_seconds', greatest(0, extract(epoch from (p_at - coalesce(v_starts, p_at)))::bigint)),
          p_at, p_dedupe)
  on conflict (dedupe_key) do nothing;

  perform public.check_winner(p_edition, p_at);
  return true;
end $$;

-- Evalúa las misiones automáticas de un jugador a partir de sus logros y estadísticas.
create or replace function public.evaluate_missions(p_edition uuid, p_player uuid, p_at timestamptz)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m record;
  v_ep public.edition_players%rowtype;
  v_progress numeric;
  v_target numeric;
  v_done boolean;
  v_was_done boolean;
  v_done_at timestamptz;
begin
  select * into v_ep from public.edition_players where edition_id = p_edition and player_id = p_player;
  if not found then return; end if;

  for m in
    select * from public.missions
    where edition_id = p_edition and type in ('advancement', 'stat')
      and (starts_at is null or starts_at <= p_at) and (ends_at is null or ends_at >= p_at)
  loop
    v_done_at := p_at;
    if m.type = 'advancement' then
      v_target := 1;
      v_done := v_ep.advancements ? (m.config ->> 'advancement');
      v_progress := case when v_done then 1 else 0 end;
      if v_done then
        begin
          v_done_at := (v_ep.advancements ->> (m.config ->> 'advancement'))::timestamptz;
        exception when others then
          v_done_at := p_at;
        end;
      end if;
    else
      v_target := coalesce((m.config ->> 'target')::numeric, 1);
      v_progress := coalesce((v_ep.stats #>> string_to_array(m.config ->> 'stat', '/'))::numeric, 0);
      v_done := v_progress >= v_target;
    end if;

    select completed_at is not null into v_was_done from public.mission_progress
    where mission_id = m.id and player_id = p_player;

    insert into public.mission_progress (mission_id, player_id, progress, target, completed_at, completed_by)
    values (m.id, p_player, least(v_progress, v_target), v_target,
            case when v_done then v_done_at end, case when v_done then 'auto' end)
    on conflict (mission_id, player_id) do update
    set progress = excluded.progress, target = excluded.target,
        completed_at = coalesce(public.mission_progress.completed_at, excluded.completed_at),
        completed_by = coalesce(public.mission_progress.completed_by, excluded.completed_by);

    if v_done and not coalesce(v_was_done, false) and m.published then
      insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
      values (p_edition, 'mission', p_player, jsonb_build_object('mission_id', m.id, 'title', m.title),
              v_done_at, 'mission:' || m.id || ':' || p_player)
      on conflict (dedupe_key) do nothing;
    end if;
  end loop;
end $$;

-- ───────────── Ingesta ─────────────
-- p_batch: array JSON de elementos {type, at, key?, uuid?, name?, ...}. Idempotente gracias a `key`.
create or replace function public.ingest_batch(p_batch jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_edition uuid;
  v_starts timestamptz;
  item jsonb;
  t text;
  v_at timestamptz;
  v_key text;
  v_player uuid;
  v_name text;
  v_old_name text;
  r jsonb;
  v_applied int := 0;
  v_skipped int := 0;
  v_unknown int := 0;
  v_ids uuid[];
  v_inserted bigint;
begin
  select id, starts_at into v_edition, v_starts from public.editions where status = 'active';
  if v_edition is null then
    return jsonb_build_object('ok', false, 'error', 'no_active_edition');
  end if;
  if jsonb_typeof(p_batch) <> 'array' then
    return jsonb_build_object('ok', false, 'error', 'batch_not_array');
  end if;

  for item in select * from jsonb_array_elements(p_batch)
  loop
    t := item ->> 'type';
    v_at := coalesce((item ->> 'at')::timestamptz, now());
    v_key := item ->> 'key';
    v_player := null;

    -- Resolver jugador (por UUID y, si no, por nombre)
    if item ? 'uuid' and item ->> 'uuid' is not null then
      v_player := (item ->> 'uuid')::uuid;
      if not exists (select 1 from public.players where id = v_player) then
        if item ->> 'name' is null then
          v_player := null;
        else
          insert into public.players (id, name, first_seen) values (v_player, item ->> 'name', null);
        end if;
      end if;
    elsif item ->> 'name' is not null then
      select p.id into v_player
      from public.players p
      join public.edition_players ep on ep.player_id = p.id and ep.edition_id = v_edition
      where lower(p.name) = lower(item ->> 'name')
      limit 1;
    end if;

    if v_player is not null then
      insert into public.edition_players (edition_id, player_id) values (v_edition, v_player)
      on conflict do nothing;
    end if;

    if t = 'roster' then
      -- {players: [{uuid, name}]} desde whitelist.json / usercache.json
      for r in select * from jsonb_array_elements(coalesce(item -> 'players', '[]'::jsonb))
      loop
        v_name := r ->> 'name';
        select name into v_old_name from public.players where id = (r ->> 'uuid')::uuid;
        if not found then
          insert into public.players (id, name) values ((r ->> 'uuid')::uuid, v_name);
        elsif v_old_name is distinct from v_name then
          update public.players
          set name = v_name, previous_names = array_append(previous_names, v_old_name)
          where id = (r ->> 'uuid')::uuid;
        end if;
        insert into public.edition_players (edition_id, player_id) values (v_edition, (r ->> 'uuid')::uuid)
        on conflict do nothing;
      end loop;
      perform public.recompute_places(v_edition);
      v_applied := v_applied + 1;

    elsif t = 'heartbeat' then
      -- {server_online, online: [{uuid, dimension}], max_players, version, motd, queue_size, avg_lag_ms}
      select coalesce(array_agg((o ->> 'uuid')::uuid), '{}') into v_ids
      from jsonb_array_elements(coalesce(item -> 'online', '[]'::jsonb)) o;

      insert into public.server_status (edition_id, online, players_online, max_players, version, motd, bridge_seen_at, updated_at)
      values (v_edition, coalesce((item ->> 'server_online')::boolean, true), cardinality(v_ids),
              (item ->> 'max_players')::int, item ->> 'version', item ->> 'motd', v_at, now())
      on conflict (edition_id) do update
      set online = excluded.online, players_online = excluded.players_online,
          max_players = coalesce(excluded.max_players, public.server_status.max_players),
          version = coalesce(excluded.version, public.server_status.version),
          motd = coalesce(excluded.motd, public.server_status.motd),
          bridge_seen_at = excluded.bridge_seen_at, updated_at = now();

      insert into public.bridge_health (edition_id, last_heartbeat_at, queue_size, avg_lag_ms)
      values (v_edition, v_at, (item ->> 'queue_size')::int, (item ->> 'avg_lag_ms')::int)
      on conflict (edition_id) do update
      set last_heartbeat_at = excluded.last_heartbeat_at, queue_size = excluded.queue_size,
          avg_lag_ms = excluded.avg_lag_ms;

      -- Solo se aplica si la lista de conectados es fiable (viene de RCON)
      if coalesce((item ->> 'online_reliable')::boolean, true) then
        -- Quien ya no está: cerrar sesión (por si se perdió el evento de salida)
        update public.sessions set left_at = v_at
        where edition_id = v_edition and left_at is null and not (player_id = any (v_ids));
        update public.edition_players set online = false, dimension = null, session_started_at = null
        where edition_id = v_edition and online and not (player_id = any (v_ids));
        -- Quien está: marcar conectado y dimensión (por si se perdió el evento de entrada)
        for r in select * from jsonb_array_elements(coalesce(item -> 'online', '[]'::jsonb))
        loop
          update public.edition_players
          set online = true, dimension = coalesce(r ->> 'dimension', dimension),
              session_started_at = coalesce(session_started_at, v_at)
          where edition_id = v_edition and player_id = (r ->> 'uuid')::uuid;
          if found then
            insert into public.sessions (edition_id, player_id, joined_at)
            values (v_edition, (r ->> 'uuid')::uuid, v_at)
            on conflict do nothing;
          end if;
        end loop;
      end if;
      v_applied := v_applied + 1;

    elsif t = 'ping' then
      -- Respaldo: estado por mcstatus.io
      insert into public.server_status (edition_id, online, players_online, max_players, version, motd, ping_seen_at, updated_at)
      values (v_edition, coalesce((item ->> 'server_online')::boolean, false), coalesce((item ->> 'players_online')::int, 0),
              (item ->> 'max_players')::int, item ->> 'version', item ->> 'motd', v_at, now())
      on conflict (edition_id) do update
      set ping_seen_at = excluded.ping_seen_at,
          max_players = coalesce(excluded.max_players, public.server_status.max_players),
          version = coalesce(excluded.version, public.server_status.version),
          motd = coalesce(excluded.motd, public.server_status.motd),
          updated_at = now();
      v_applied := v_applied + 1;

    elsif t = 'bridge_error' then
      insert into public.bridge_health (edition_id, last_error, last_error_at)
      values (v_edition, left(item ->> 'message', 500), v_at)
      on conflict (edition_id) do update set last_error = excluded.last_error, last_error_at = excluded.last_error_at;
      v_applied := v_applied + 1;

    elsif v_player is null then
      v_unknown := v_unknown + 1;

    elsif t = 'stats' then
      -- {uuid, play_time_ticks, deaths, mob_kills, player_kills, distance_cm, stats: {...}}
      update public.edition_players
      set play_time_ticks = coalesce((item ->> 'play_time_ticks')::bigint, play_time_ticks),
          deaths_stat = coalesce((item ->> 'deaths')::int, deaths_stat),
          mob_kills = coalesce((item ->> 'mob_kills')::int, mob_kills),
          player_kills = coalesce((item ->> 'player_kills')::int, player_kills),
          distance_cm = coalesce((item ->> 'distance_cm')::bigint, distance_cm),
          stats = coalesce(item -> 'stats', stats),
          stats_updated_at = v_at
      where edition_id = v_edition and player_id = v_player;

      if coalesce((item ->> 'deaths')::int, 0) > 0 then
        -- Confirma la muerte del log o, si el log se perdió, elimina con causa desconocida.
        update public.deaths set confirmed_by_stats = true
        where edition_id = v_edition and player_id = v_player and is_elimination and not reverted;
        if not found and not exists (
          select 1 from public.deaths where edition_id = v_edition and player_id = v_player and reverted
        ) then
          perform public.register_death(v_edition, v_player, v_at, 'unknown', null, null, null,
                                        'Murió sin testigos', 'stats', 'death:stats:' || v_player);
        end if;
      end if;
      perform public.evaluate_missions(v_edition, v_player, v_at);
      v_applied := v_applied + 1;

    elsif t = 'advancements' then
      -- {uuid, done: {"minecraft:story/mine_stone": "2026-12-01T18:22:01Z", ...}}
      update public.edition_players set advancements = coalesce(item -> 'done', '{}'::jsonb)
      where edition_id = v_edition and player_id = v_player;
      perform public.evaluate_missions(v_edition, v_player, v_at);
      v_applied := v_applied + 1;

    elsif t = 'death_location' then
      insert into public.death_locations (death_id, dimension, x, y, z)
      select d.id, item ->> 'dimension', (item ->> 'x')::int, (item ->> 'y')::int, (item ->> 'z')::int
      from public.deaths d
      where d.edition_id = v_edition and d.player_id = v_player and d.is_elimination and not d.reverted
      order by d.died_at limit 1
      on conflict (death_id) do nothing;
      v_applied := v_applied + 1;

    elsif t = 'death' then
      if v_key is not null and exists (select 1 from public.events where dedupe_key = v_key) then
        v_skipped := v_skipped + 1;
      else
        perform public.register_death(v_edition, v_player, v_at, coalesce(item ->> 'death_key', 'unknown'),
                                      item ->> 'killer', item ->> 'weapon', item ->> 'message_en',
                                      item ->> 'message_es', 'log', v_key);
        v_applied := v_applied + 1;
      end if;

    elsif t in ('join', 'leave', 'advancement') then
      insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
      values (v_edition, t, v_player, coalesce(item -> 'data', '{}'::jsonb), v_at, v_key)
      on conflict (dedupe_key) do nothing;
      get diagnostics v_inserted = row_count;
      if v_inserted = 0 then
        v_skipped := v_skipped + 1;
      else
        if t = 'join' then
          update public.players
          set first_seen = least(coalesce(first_seen, v_at), v_at), last_seen = greatest(coalesce(last_seen, v_at), v_at)
          where id = v_player;
          -- Los eventos históricos (importación) no tocan el estado «conectado ahora»
          if not coalesce((item ->> 'historical')::boolean, false) then
            update public.edition_players set online = true, session_started_at = v_at
            where edition_id = v_edition and player_id = v_player;
          end if;
          update public.sessions set left_at = v_at
          where edition_id = v_edition and player_id = v_player and left_at is null;
          insert into public.sessions (edition_id, player_id, joined_at) values (v_edition, v_player, v_at);
        elsif t = 'leave' then
          update public.players set last_seen = greatest(coalesce(last_seen, v_at), v_at) where id = v_player;
          update public.sessions set left_at = v_at
          where edition_id = v_edition and player_id = v_player and left_at is null;
          if not coalesce((item ->> 'historical')::boolean, false) then
            update public.edition_players set online = false, dimension = null, session_started_at = null
            where edition_id = v_edition and player_id = v_player;
          end if;
        end if;
        v_applied := v_applied + 1;
      end if;

    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  return jsonb_build_object('ok', true, 'applied', v_applied, 'skipped', v_skipped, 'unknown_player', v_unknown);
end $$;

-- ───────────── Operaciones de administración (panel) ─────────────

-- Revertir una eliminación (un admin ha revivido al jugador).
create or replace function public.admin_revert_elimination(p_edition uuid, p_player uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'solo admins';
  end if;
  update public.edition_players
  set status = 'alive', elimination_place = null, eliminated_at = null, survived_seconds = null
  where edition_id = p_edition and player_id = p_player;
  update public.deaths set reverted = true where edition_id = p_edition and player_id = p_player and not reverted;
  update public.events set is_public = false
  where edition_id = p_edition and player_id = p_player and type = 'death';
  update public.editions set winner_player_id = null, winner_declared_at = null
  where id = p_edition and winner_player_id is not null;
  delete from public.events where edition_id = p_edition and type = 'winner';
  perform public.recompute_places(p_edition);
end $$;

-- Proclamar ganador a mano.
create or replace function public.admin_declare_winner(p_edition uuid, p_player uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'solo admins';
  end if;
  update public.editions set winner_player_id = p_player, winner_declared_at = now() where id = p_edition;
  insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
  values (p_edition, 'winner', p_player, '{"manual": true}', now(), 'winner:' || p_edition)
  on conflict (dedupe_key) do update set player_id = excluded.player_id, at = excluded.at;
end $$;

-- Completar una misión manual.
create or replace function public.admin_complete_mission(p_mission uuid, p_player uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.missions%rowtype;
begin
  if not public.is_admin() then
    raise exception 'solo admins';
  end if;
  select * into m from public.missions where id = p_mission;
  insert into public.mission_progress (mission_id, player_id, progress, target, completed_at, completed_by)
  values (p_mission, p_player, 1, 1, now(), coalesce((select auth.jwt()) ->> 'email', 'admin'))
  on conflict (mission_id, player_id) do update
  set progress = public.mission_progress.target, completed_at = coalesce(public.mission_progress.completed_at, now()),
      completed_by = coalesce(public.mission_progress.completed_by, excluded.completed_by);
  insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
  values (m.edition_id, 'mission', p_player, jsonb_build_object('mission_id', m.id, 'title', m.title), now(),
          'mission:' || m.id || ':' || p_player)
  on conflict (dedupe_key) do nothing;
end $$;

-- Permisos: las funciones internas solo las ejecuta service_role; las de admin, usuarios autenticados (y dentro se comprueba is_admin).
revoke all on function public.recompute_places(uuid) from public, anon, authenticated;
revoke all on function public.check_winner(uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.register_death(uuid, uuid, timestamptz, text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.evaluate_missions(uuid, uuid, timestamptz) from public, anon, authenticated;
revoke all on function public.ingest_batch(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_batch(jsonb) to service_role;

revoke all on function public.admin_revert_elimination(uuid, uuid) from public, anon;
revoke all on function public.admin_declare_winner(uuid, uuid) from public, anon;
revoke all on function public.admin_complete_mission(uuid, uuid) from public, anon;
grant execute on function public.admin_revert_elimination(uuid, uuid) to authenticated;
grant execute on function public.admin_declare_winner(uuid, uuid) to authenticated;
grant execute on function public.admin_complete_mission(uuid, uuid) to authenticated;
