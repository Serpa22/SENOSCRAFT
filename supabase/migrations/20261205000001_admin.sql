-- SENOS · Fase 5: galería (almacén de fotos) y operaciones del panel de administración.

-- ───────────── Fotos de la galería ─────────────
-- Almacén público de solo imágenes. Leer una foto por su dirección no pasa por RLS; subir y borrar, solo admins.
-- No hay política de lectura a propósito: así nadie puede listar el contenido del almacén.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 6291456, array['image/webp', 'image/jpeg', 'image/png', 'image/avif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "media: admin sube" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select public.is_admin()));
create policy "media: admin borra" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));

create index if not exists media_public_idx on public.media (edition_id, sort, taken_at desc) where approved;

-- ───────────── Acceso al panel ─────────────
-- El panel entra con un enlace al correo y NO admite registros: la cuenta se crea aquí, solo para correos de la lista de admins.
create or replace function private.ensure_auth_user(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
  v_id uuid := gen_random_uuid();
begin
  if exists (select 1 from auth.users where lower(email) = v_email) then
    return;
  end if;
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                          raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                          confirmation_token, recovery_token, email_change_token_new, email_change)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email, '', now(),
          '{"provider": "email", "providers": ["email"]}', '{}', now(), now(), '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true),
          'email', null, now(), now());
end $$;
revoke all on function private.ensure_auth_user(text) from public, anon, authenticated;

select private.ensure_auth_user(email) from public.admins;

create or replace function public.admin_add_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'solo admins'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'correo no válido'; end if;
  insert into public.admins (email) values (v_email) on conflict do nothing;
  perform private.ensure_auth_user(v_email);
end $$;

create or replace function public.admin_remove_admin(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(p_email));
begin
  if not public.is_admin() then raise exception 'solo admins'; end if;
  if v_email = lower(coalesce((select auth.jwt()) ->> 'email', '')) then
    raise exception 'no puedes quitarte a ti mismo';
  end if;
  delete from public.admins where lower(email) = v_email;
  delete from auth.users where lower(email) = v_email;
end $$;

-- ───────────── Jugadores ─────────────
-- Eliminación a mano, para cuando el puente no vio una muerte. Usa el mismo camino que las automáticas.
create or replace function public.admin_eliminate(p_edition uuid, p_player uuid, p_message text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_msg text;
begin
  if not public.is_admin() then raise exception 'solo admins'; end if;
  select name into v_name from public.players where id = p_player;
  if v_name is null then raise exception 'jugador desconocido'; end if;
  v_msg := v_name || ' ' || coalesce(nullif(trim(p_message), ''), 'cayó sin testigos');
  if not public.register_death(p_edition, p_player, now(), 'admin', null, null, null, left(v_msg, 200), 'admin',
                               'admin-death:' || p_edition || ':' || p_player || ':' || extract(epoch from now())::bigint) then
    raise exception 'ese jugador no está vivo en esta edición';
  end if;
end $$;

-- ───────────── Ediciones ─────────────
create or replace function public.admin_create_edition(
  p_slug text, p_name text, p_number int, p_starts timestamptz, p_max int, p_palette jsonb, p_copy jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.is_admin() then raise exception 'solo admins'; end if;
  if p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(p_slug) > 40 then raise exception 'dirección no válida'; end if;
  if p_slug in ('admin', 'api', 'legal', 'servidor', 'jugador', 'direcciones') then raise exception 'esa dirección está reservada'; end if;
  if length(trim(p_name)) < 2 then raise exception 'falta el nombre'; end if;
  insert into public.editions (slug, name, number, status, starts_at, max_players, palette, copy)
  values (p_slug, trim(p_name), p_number, 'upcoming', p_starts, greatest(2, least(100, coalesce(p_max, 12))),
          coalesce(p_palette, '{}'), coalesce(p_copy, '{}'))
  returning id into v_id;
  return v_id;
end $$;

-- Pasar el testigo: la edición activa se archiva y la elegida pasa a ser la activa (el puente escribe siempre en la activa).
create or replace function public.admin_activate_edition(p_edition uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'solo admins'; end if;
  if not exists (select 1 from public.editions where id = p_edition) then raise exception 'edición desconocida'; end if;
  update public.editions set status = 'archive', ends_at = coalesce(ends_at, now())
  where status = 'active' and id <> p_edition;
  update public.editions set status = 'active', starts_at = coalesce(starts_at, now()), ends_at = null where id = p_edition;
end $$;

revoke all on function public.admin_add_admin(text) from public, anon;
revoke all on function public.admin_remove_admin(text) from public, anon;
revoke all on function public.admin_eliminate(uuid, uuid, text) from public, anon;
revoke all on function public.admin_create_edition(text, text, int, timestamptz, int, jsonb, jsonb) from public, anon;
revoke all on function public.admin_activate_edition(uuid) from public, anon;
grant execute on function public.admin_add_admin(text), public.admin_remove_admin(text), public.admin_eliminate(uuid, uuid, text),
  public.admin_create_edition(text, text, int, timestamptz, int, jsonb, jsonb), public.admin_activate_edition(uuid) to authenticated;

-- Mismo patrón que el resto: la función con privilegios vive en el esquema privado y en público queda un envoltorio.
alter function public.admin_add_admin(text) set schema private;
alter function public.admin_remove_admin(text) set schema private;
alter function public.admin_eliminate(uuid, uuid, text) set schema private;
alter function public.admin_create_edition(text, text, int, timestamptz, int, jsonb, jsonb) set schema private;
alter function public.admin_activate_edition(uuid) set schema private;

create function public.admin_add_admin(p_email text) returns void
language sql security invoker set search_path = '' as $$ select private.admin_add_admin(p_email); $$;
create function public.admin_remove_admin(p_email text) returns void
language sql security invoker set search_path = '' as $$ select private.admin_remove_admin(p_email); $$;
create function public.admin_eliminate(p_edition uuid, p_player uuid, p_message text) returns void
language sql security invoker set search_path = '' as $$ select private.admin_eliminate(p_edition, p_player, p_message); $$;
create function public.admin_create_edition(p_slug text, p_name text, p_number int, p_starts timestamptz, p_max int, p_palette jsonb, p_copy jsonb) returns uuid
language sql security invoker set search_path = '' as $$ select private.admin_create_edition(p_slug, p_name, p_number, p_starts, p_max, p_palette, p_copy); $$;
create function public.admin_activate_edition(p_edition uuid) returns void
language sql security invoker set search_path = '' as $$ select private.admin_activate_edition(p_edition); $$;

revoke all on function public.admin_add_admin(text) from public, anon;
revoke all on function public.admin_remove_admin(text) from public, anon;
revoke all on function public.admin_eliminate(uuid, uuid, text) from public, anon;
revoke all on function public.admin_create_edition(text, text, int, timestamptz, int, jsonb, jsonb) from public, anon;
revoke all on function public.admin_activate_edition(uuid) from public, anon;
grant execute on function public.admin_add_admin(text), public.admin_remove_admin(text), public.admin_eliminate(uuid, uuid, text),
  public.admin_create_edition(text, text, int, timestamptz, int, jsonb, jsonb), public.admin_activate_edition(uuid) to authenticated;

-- Para borrar una foto, el almacén necesita poder verla: lectura de filas solo para admins (el público sigue sin poder listar).
create policy "media: admin ve" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (select public.is_admin()));
