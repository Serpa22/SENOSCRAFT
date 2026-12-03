-- Resurrecciones. En SENOSDEATH III el datapack del servidor pasa a espectador a quien muere y permite
-- revivirlo (ritual hasta el día 10, o un admin). El puente envía el modo de juego guardado de cada jugador
-- (elemento «gamemode») y aquí se deshace la eliminación cuando alguien caído vuelve a estar en supervivencia.

create or replace function public.auto_revive(p_edition uuid, p_player uuid, p_at timestamptz)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ep public.edition_players%rowtype;
  v_death bigint;
begin
  select * into v_ep from public.edition_players
  where edition_id = p_edition and player_id = p_player for update;
  -- Margen de 2 minutos: el archivo del jugador puede haberse guardado justo alrededor de la muerte.
  if not found or v_ep.status <> 'eliminated' or v_ep.eliminated_at is null
     or p_at < v_ep.eliminated_at + interval '2 minutes' then
    return false;
  end if;

  select id into v_death from public.deaths
  where edition_id = p_edition and player_id = p_player and is_elimination and not reverted
  order by died_at desc limit 1;

  update public.edition_players
  set status = 'alive', elimination_place = null, eliminated_at = null, survived_seconds = null
  where edition_id = p_edition and player_id = p_player;
  update public.deaths set reverted = true
  where edition_id = p_edition and player_id = p_player and is_elimination and not reverted;

  -- Si ya se había proclamado ganador, deja de valer: vuelve a haber más de uno en pie.
  update public.editions set winner_player_id = null, winner_declared_at = null
  where id = p_edition and winner_player_id is not null;
  delete from public.events where edition_id = p_edition and type = 'winner';
  perform public.recompute_places(p_edition);

  -- La muerte sigue en la crónica (ocurrió); se añade el regreso.
  insert into public.events (edition_id, type, player_id, data, at, dedupe_key)
  values (p_edition, 'revive', p_player, jsonb_build_object('died_at', v_ep.eliminated_at), p_at,
          'revive:' || p_player || ':' || coalesce(v_death::text, '0'))
  on conflict (dedupe_key) do nothing;
  return true;
end $$;

revoke all on function public.auto_revive(uuid, uuid, timestamptz) from public, anon, authenticated;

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

    elsif t = 'gamemode' then
      -- {uuid, mode, alive}: modo de juego guardado. Supervivencia y con vida después de haber caído = ha sido revivido.
      -- El modo espectador no elimina a nadie (los admins también lo usan): las muertes solo salen del log y las estadísticas.
      if (item ->> 'mode')::int = 0 and coalesce((item ->> 'alive')::boolean, true)
         and public.auto_revive(v_edition, v_player, v_at) then
        v_applied := v_applied + 1;
      else
        v_skipped := v_skipped + 1;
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

revoke all on function public.ingest_batch(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_batch(jsonb) to service_role;
