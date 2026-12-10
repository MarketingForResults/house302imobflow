-- Prevent anonymous callers from probing user roles through SECURITY DEFINER helpers.
-- These helpers are required by authenticated RLS policies, but never by anon.

REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_operational_user(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_any_role(uuid, text[]) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_security_operator(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_master_operator(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_operational_user(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_security_operator(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_master_operator(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
