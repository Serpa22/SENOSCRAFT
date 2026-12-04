-- Teselas del mapa a tamaño real (un píxel por bloque, 512×512 por región). Solo se guarda la última versión
-- publicada de cada región, más las que aún esperan el retraso: la función `map` borra las anteriores.

create table if not exists public.map_tiles (
  id bigint generated always as identity primary key,
  edition_id uuid not null references public.editions (id) on delete cascade,
  dimension text not null default 'overworld',
  rx int not null,
  rz int not null,
  day date not null,
  path text not null,
  publish_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (edition_id, dimension, rx, rz, day)
);
create index if not exists map_tiles_lookup on public.map_tiles (edition_id, dimension, publish_at);

alter table public.map_tiles enable row level security;
create policy "lectura publica" on public.map_tiles for select to anon, authenticated
  using (publish_at <= now() or (select public.is_admin()));
create policy "admin edita" on public.map_tiles for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admin borra" on public.map_tiles for delete to authenticated using ((select public.is_admin()));

revoke all on public.map_tiles from anon, authenticated;
grant select on public.map_tiles to anon, authenticated;
grant update, delete on public.map_tiles to authenticated;
