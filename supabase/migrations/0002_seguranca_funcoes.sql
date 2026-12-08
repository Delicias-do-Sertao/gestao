-- Endurece as funções apontadas pelo Security Advisor do Supabase.

-- Funções de gatilho não precisam ser chamáveis pela API.
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.notes_versionar() from public, anon, authenticated;

-- Funções de permissão: só usuários logados (as políticas de RLS precisam delas).
-- Elas só respondem sobre o próprio usuário, então não vazam dados.
revoke execute on function public.is_active() from public, anon;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_gestor() from public, anon;
revoke execute on function public.nivel_area(public.area) from public, anon;
revoke execute on function public.pode_ler(public.area) from public, anon;
revoke execute on function public.pode_editar(public.area) from public, anon;
grant execute on function public.is_active() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_gestor() to authenticated;
grant execute on function public.nivel_area(public.area) to authenticated;
grant execute on function public.pode_ler(public.area) to authenticated;
grant execute on function public.pode_editar(public.area) to authenticated;

alter function public.touch_updated_at() set search_path = public;
