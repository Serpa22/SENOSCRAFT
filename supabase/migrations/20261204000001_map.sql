-- Mapa diario: datos para colocar la imagen en el mundo, almacén de imágenes y zonas de muerte.

alter table public.map_snapshots
  add column if not exists origin_x int,          -- bloque del mundo en la esquina superior izquierda
  add column if not exists origin_z int,
  add column if not exists blocks_per_px int not null default 1;

-- Almacén público de solo lectura por dirección exacta: no hay política de listado, y el nombre de cada imagen
-- lleva una parte aleatoria, así que una captura no se puede ver hasta que su fila se publica.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('maps', 'maps', true, 8000000, array['image/png'])
on conflict (id) do nothing;

-- Zonas de muerte: nunca la coordenada exacta. Se redondea a celdas de 128 bloques y solo se enseña
-- pasado el mismo retraso que el mapa (como mínimo, un día).
create or replace function private.death_zones(p_edition uuid)
returns table (death_id bigint, player_id uuid, died_at timestamptz, dimension text, zone_x int, zone_z int, revived boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.player_id, d.died_at, coalesce(l.dimension, 'overworld'),
         (floor(l.x / 128.0) * 128 + 64)::int, (floor(l.z / 128.0) * 128 + 64)::int, d.reverted
  from public.deaths d
  join public.death_locations l on l.death_id = d.id
  join public.players p on p.id = d.player_id and not p.hidden
  where d.edition_id = p_edition
    and d.is_elimination
    and d.died_at <= now() - make_interval(days => greatest(1, coalesce(
          (select (s.value #>> '{}')::int from public.settings s where s.key = 'map_delay_days'), 1)));
$$;

create or replace function public.death_zones(p_edition uuid)
returns table (death_id bigint, player_id uuid, died_at timestamptz, dimension text, zone_x int, zone_z int, revived boolean)
language sql stable security invoker set search_path = ''
as $$ select * from private.death_zones(p_edition); $$;

revoke all on function private.death_zones(uuid) from public;
revoke all on function public.death_zones(uuid) from public;
grant execute on function private.death_zones(uuid) to anon, authenticated;
grant execute on function public.death_zones(uuid) to anon, authenticated;

-- El lugar de la muerte se une a la muerte más reciente anterior al dato (aunque después lo hayan revivido).
do $do$
declare
  d text;
  old text := $o$      where d.edition_id = v_edition and d.player_id = v_player and d.is_elimination and not d.reverted
      order by d.died_at limit 1$o$;
  new text := $n$      where d.edition_id = v_edition and d.player_id = v_player and d.is_elimination and d.died_at <= v_at
      order by d.died_at desc limit 1$n$;
begin
  select pg_get_functiondef('public.ingest_batch(jsonb)'::regprocedure) into d;
  if position(new in d) > 0 then return; end if;
  if position(old in d) = 0 then raise exception 'marcador no encontrado'; end if;
  execute replace(d, old, new);
end $do$;

revoke all on function public.ingest_batch(jsonb) from public, anon, authenticated;
grant execute on function public.ingest_batch(jsonb) to service_role;
