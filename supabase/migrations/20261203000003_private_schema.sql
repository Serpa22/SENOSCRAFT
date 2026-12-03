-- Las funciones SECURITY DEFINER salen del esquema público (expuesto por la API) a uno privado.
-- En público quedan solo envoltorios SECURITY INVOKER, así el asesor de seguridad de Supabase no da avisos.

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

alter function public.is_admin() set schema private;
alter function public.player_visible(uuid) set schema private;
alter function public.admin_revert_elimination(uuid, uuid) set schema private;
alter function public.admin_declare_winner(uuid, uuid) set schema private;
alter function public.admin_complete_mission(uuid, uuid) set schema private;

-- Envoltorios sin privilegios propios
create function public.is_admin() returns boolean
language sql stable security invoker set search_path = ''
as $$ select private.is_admin(); $$;

create function public.admin_revert_elimination(p_edition uuid, p_player uuid) returns void
language sql security invoker set search_path = ''
as $$ select private.admin_revert_elimination(p_edition, p_player); $$;

create function public.admin_declare_winner(p_edition uuid, p_player uuid) returns void
language sql security invoker set search_path = ''
as $$ select private.admin_declare_winner(p_edition, p_player); $$;

create function public.admin_complete_mission(p_mission uuid, p_player uuid) returns void
language sql security invoker set search_path = ''
as $$ select private.admin_complete_mission(p_mission, p_player); $$;

revoke all on function public.is_admin() from public;
revoke all on function public.admin_revert_elimination(uuid, uuid) from public, anon;
revoke all on function public.admin_declare_winner(uuid, uuid) from public, anon;
revoke all on function public.admin_complete_mission(uuid, uuid) from public, anon;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.admin_revert_elimination(uuid, uuid) to authenticated;
grant execute on function public.admin_declare_winner(uuid, uuid) to authenticated;
grant execute on function public.admin_complete_mission(uuid, uuid) to authenticated;
