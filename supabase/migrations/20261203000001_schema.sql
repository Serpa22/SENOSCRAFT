-- SENOS · esquema base
-- Todo lleva edition_id para que SENOSCRAFT I y II (y futuras ediciones) se enchufen sin cambios.

create extension if not exists pgcrypto;

-- ───────────── Tablas ─────────────

create table public.players (
  id uuid primary key,                         -- UUID de Minecraft
  name text not null,
  previous_names text[] not null default '{}',
  first_seen timestamptz,
  last_seen timestamptz,
  hidden boolean not null default false,       -- RGPD: quien no quiera aparecer
  created_at timestamptz not null default now()
);
create index players_name_lower_idx on public.players (lower(name));

create table public.editions (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  number int not null,
  status text not null default 'upcoming' check (status in ('active', 'archive', 'upcoming')),
  starts_at timestamptz,
  ends_at timestamptz,
  max_players int not null default 12,
  palette jsonb not null default '{}',
  copy jsonb not null default '{}',
  cover_url text,
  winner_player_id uuid references public.players (id),
  winner_declared_at timestamptz,
  created_at timestamptz not null default now()
);
-- Solo puede haber una edición activa a la vez
create unique index editions_one_active on public.editions ((status)) where status = 'active';

create table public.edition_players (
  edition_id uuid not null references public.editions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  status text not null default 'alive' check (status in ('alive', 'eliminated')),
  elimination_place int,
  eliminated_at timestamptz,
  survived_seconds bigint,
  online boolean not null default false,
  dimension text,
  session_started_at timestamptz,
  play_time_ticks bigint not null default 0,
  deaths_stat int not null default 0,
  mob_kills int not null default 0,
  player_kills int not null default 0,
  distance_cm bigint not null default 0,
  stats jsonb not null default '{}',
  advancements jsonb not null default '{}',
  stats_updated_at timestamptz,
  primary key (edition_id, player_id)
);
create index edition_players_player_idx on public.edition_players (player_id);

create table public.sessions (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.editions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  joined_at timestamptz not null,
  left_at timestamptz
);
create index sessions_player_idx on public.sessions (edition_id, player_id, joined_at desc);
create unique index sessions_one_open on public.sessions (edition_id, player_id) where left_at is null;

create table public.deaths (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.editions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  death_key text not null,                     -- clave death.* del archivo de idioma, o 'unknown'
  killer text,
  weapon text,
  message_en text,
  message_es text,
  died_at timestamptz not null,
  hours_played numeric(10, 2),
  place int,
  is_elimination boolean not null default true,
  source text not null default 'log' check (source in ('log', 'stats', 'admin')),
  confirmed_by_stats boolean not null default false,
  reverted boolean not null default false,
  created_at timestamptz not null default now()
);
create index deaths_edition_idx on public.deaths (edition_id, died_at);
create index deaths_player_idx on public.deaths (player_id);

-- Coordenadas de las muertes: tabla aparte y SIN lectura pública (privacidad: la web no sirve para cazar a nadie).
create table public.death_locations (
  death_id bigint primary key references public.deaths (id) on delete cascade,
  dimension text,
  x int,
  y int,
  z int
);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  title text not null,
  description text,
  type text not null check (type in ('advancement', 'stat', 'manual')),
  -- advancement: {"advancement": "minecraft:end/root"} · stat: {"stat": "minecraft:killed/minecraft:zombie", "target": 100}
  config jsonb not null default '{}',
  reward text,
  starts_at timestamptz,
  ends_at timestamptz,
  sort int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create index missions_edition_idx on public.missions (edition_id, sort);

create table public.mission_progress (
  mission_id uuid not null references public.missions (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete cascade,
  progress numeric not null default 0,
  target numeric not null default 1,
  completed_at timestamptz,
  completed_by text,                           -- 'auto' o el email del admin
  primary key (mission_id, player_id)
);
create index mission_progress_player_idx on public.mission_progress (player_id);

create table public.events (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.editions (id) on delete cascade,
  type text not null,                          -- join, leave, death, advancement, mission, winner, milestone…
  player_id uuid references public.players (id) on delete cascade,
  data jsonb not null default '{}',
  at timestamptz not null,
  is_public boolean not null default true,
  dedupe_key text unique,                      -- idempotencia: el puente puede reenviar sin duplicar
  created_at timestamptz not null default now()
);
create index events_feed_idx on public.events (edition_id, at desc);
create index events_player_idx on public.events (player_id, at desc);

create table public.server_status (
  edition_id uuid primary key references public.editions (id) on delete cascade,
  online boolean not null default false,
  players_online int not null default 0,
  max_players int,
  version text,
  motd text,
  bridge_seen_at timestamptz,                  -- último latido del puente
  ping_seen_at timestamptz,                    -- último ping (mcstatus.io)
  updated_at timestamptz not null default now()
);

-- Salud del puente: solo para el panel de administración
create table public.bridge_health (
  edition_id uuid primary key references public.editions (id) on delete cascade,
  last_heartbeat_at timestamptz,
  queue_size int,
  avg_lag_ms int,
  last_error text,
  last_error_at timestamptz,
  last_map_render_at timestamptz,
  details jsonb not null default '{}'
);

create table public.map_renders (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.editions (id) on delete cascade,
  day date not null,
  dimension text not null default 'overworld',
  path text not null,
  publish_at timestamptz not null default now(),   -- permite publicar con 0, 1 o 3 días de retraso
  created_at timestamptz not null default now(),
  unique (edition_id, day, dimension)
);

create table public.map_snapshots (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.editions (id) on delete cascade,
  day date not null,
  dimension text not null default 'overworld',
  image_path text not null,
  width int,
  height int,
  publish_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (edition_id, day, dimension)
);

create table public.media (
  id uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions (id) on delete cascade,
  kind text not null check (kind in ('photo', 'clip', 'youtube', 'twitch', 'tiktok')),
  url text not null,
  thumb_url text,
  blur_data text,
  title text,
  author text,
  player_ids uuid[] not null default '{}',
  category text check (category in ('construccion', 'muerte_epica', 'evento', 'meme')),
  taken_at timestamptz,
  featured boolean not null default false,
  approved boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index media_edition_idx on public.media (edition_id, taken_at desc);

create table public.settings (
  key text primary key,
  value jsonb not null,
  is_public boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.admins (
  email text primary key,
  added_at timestamptz not null default now()
);

-- ───────────── Funciones auxiliares ─────────────

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))
  );
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

create or replace function public.player_visible(p_player uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_player is null or exists (select 1 from public.players p where p.id = p_player and not p.hidden);
$$;
revoke all on function public.player_visible(uuid) from public;
grant execute on function public.player_visible(uuid) to anon, authenticated;

-- ───────────── RLS ─────────────
-- Lectura pública solo de lo aprobado y no oculto. Escritura: solo service_role (Edge Functions) o admins.

alter table public.players enable row level security;
alter table public.editions enable row level security;
alter table public.edition_players enable row level security;
alter table public.sessions enable row level security;
alter table public.deaths enable row level security;
alter table public.death_locations enable row level security;
alter table public.missions enable row level security;
alter table public.mission_progress enable row level security;
alter table public.events enable row level security;
alter table public.server_status enable row level security;
alter table public.bridge_health enable row level security;
alter table public.map_renders enable row level security;
alter table public.map_snapshots enable row level security;
alter table public.media enable row level security;
alter table public.settings enable row level security;
alter table public.admins enable row level security;

create policy "lectura publica" on public.players for select to anon, authenticated using (not hidden or (select public.is_admin()));
create policy "lectura publica" on public.editions for select to anon, authenticated using (true);
create policy "lectura publica" on public.edition_players for select to anon, authenticated
  using ((select public.is_admin()) or public.player_visible(player_id));
create policy "lectura publica" on public.sessions for select to anon, authenticated
  using ((select public.is_admin()) or public.player_visible(player_id));
create policy "lectura publica" on public.deaths for select to anon, authenticated
  using ((select public.is_admin()) or (not reverted and public.player_visible(player_id)));
create policy "lectura publica" on public.missions for select to anon, authenticated
  using (published or (select public.is_admin()));
create policy "lectura publica" on public.mission_progress for select to anon, authenticated
  using ((select public.is_admin()) or public.player_visible(player_id));
create policy "lectura publica" on public.events for select to anon, authenticated
  using ((select public.is_admin()) or (is_public and public.player_visible(player_id)));
create policy "lectura publica" on public.server_status for select to anon, authenticated using (true);
create policy "lectura publica" on public.map_renders for select to anon, authenticated
  using (publish_at <= now() or (select public.is_admin()));
create policy "lectura publica" on public.map_snapshots for select to anon, authenticated
  using (publish_at <= now() or (select public.is_admin()));
create policy "lectura publica" on public.media for select to anon, authenticated
  using (approved or (select public.is_admin()));
create policy "lectura publica" on public.settings for select to anon, authenticated
  using (is_public or (select public.is_admin()));

-- Solo admins: coordenadas de muertes, salud del puente y lista de admins
create policy "solo admins" on public.death_locations for select to authenticated using ((select public.is_admin()));
create policy "solo admins" on public.bridge_health for select to authenticated using ((select public.is_admin()));
create policy "solo admins" on public.admins for select to authenticated using ((select public.is_admin()));

-- Escritura desde el panel (rol admin)
do $$
declare t text;
begin
  foreach t in array array['players', 'editions', 'edition_players', 'missions', 'mission_progress', 'events',
                           'media', 'settings', 'admins', 'map_renders', 'map_snapshots', 'deaths']
  loop
    execute format('create policy "admin inserta" on public.%I for insert to authenticated with check ((select public.is_admin()))', t);
    execute format('create policy "admin edita" on public.%I for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))', t);
    execute format('create policy "admin borra" on public.%I for delete to authenticated using ((select public.is_admin()))', t);
  end loop;
end $$;

-- Privilegios: anon solo lee; el detalle lo deciden las políticas de arriba
revoke all on all tables in schema public from anon, authenticated;
grant select on public.players, public.editions, public.edition_players, public.sessions, public.deaths,
  public.missions, public.mission_progress, public.events, public.server_status, public.map_renders,
  public.map_snapshots, public.media, public.settings to anon, authenticated;
grant select on public.death_locations, public.bridge_health, public.admins to authenticated;
grant insert, update, delete on public.players, public.editions, public.edition_players, public.missions,
  public.mission_progress, public.events, public.media, public.settings, public.admins, public.map_renders,
  public.map_snapshots, public.deaths to authenticated;

-- ───────────── Vistas (respetan RLS: security_invoker) ─────────────

create view public.v_roster with (security_invoker = true) as
select
  ep.edition_id,
  p.id as player_id,
  p.name,
  ep.status,
  ep.elimination_place,
  ep.eliminated_at,
  ep.survived_seconds,
  ep.online,
  ep.dimension,
  ep.session_started_at,
  ep.play_time_ticks,
  round(ep.play_time_ticks / 72000.0, 2) as hours_played,
  ep.mob_kills,
  ep.player_kills,
  ep.distance_cm,
  p.first_seen,
  p.last_seen,
  d.death_key,
  d.message_es as death_message,
  d.killer
from public.edition_players ep
join public.players p on p.id = ep.player_id
left join lateral (
  select dd.death_key, dd.message_es, dd.killer
  from public.deaths dd
  where dd.edition_id = ep.edition_id and dd.player_id = ep.player_id and dd.is_elimination and not dd.reverted
  order by dd.died_at
  limit 1
) d on true;

create view public.v_edition_summary with (security_invoker = true) as
select
  e.id as edition_id,
  e.slug,
  count(ep.player_id) as total_players,
  count(ep.player_id) filter (where ep.status = 'alive') as alive,
  count(ep.player_id) filter (where ep.online) as online,
  coalesce(sum(ep.play_time_ticks), 0) as total_ticks,
  max(ep.eliminated_at) as last_death_at
from public.editions e
left join public.edition_players ep on ep.edition_id = e.id
group by e.id, e.slug;

grant select on public.v_roster, public.v_edition_summary to anon, authenticated;

-- ───────────── Realtime ─────────────
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.events, public.edition_players, public.server_status, public.editions;
  end if;
end $$;

-- ───────────── Datos iniciales ─────────────
insert into public.editions (slug, name, number, status, starts_at, max_players, palette) values
  ('senoscraft-i', 'SENOSCRAFT I', 1, 'archive', null, 12, '{"accent": "#8FD14F", "deep": "#4B6B2A", "bg": "#0B0F08"}'),
  ('senoscraft-ii', 'SENOSCRAFT II', 2, 'archive', null, 12, '{"accent": "#5FE1FF", "deep": "#1F6F9C", "bg": "#060C12"}'),
  ('senosdeath-iii', 'SENOSDEATH III', 3, 'active', '2026-12-01T00:00:00+01:00', 12, '{"accent": "#E23BFF", "deep": "#8B2BE2", "bg": "#07060B"}');

insert into public.admins (email) values ('serpainer22@gmail.com');

insert into public.settings (key, value, is_public) values
  ('show_server_ip', 'false', true),
  ('map_delay_days', '1', true),
  ('death_coords_mode', '"zone"', true),
  ('sounds_enabled', 'false', true),
  ('discord_url', 'null', true),
  ('banner', 'null', true),
  ('auto_winner', 'true', false);
