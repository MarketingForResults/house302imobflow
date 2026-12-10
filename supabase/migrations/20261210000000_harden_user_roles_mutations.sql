-- Security hardening: user roles may only be mutated by trusted server-side
-- service-role functions. Authenticated clients may read their own roles (and
-- admins may read all roles) but cannot grant themselves or others privileges.

DROP POLICY IF EXISTS "roles admin manage" ON public.user_roles;
DROP POLICY IF EXISTS "roles master manage" ON public.user_roles;

-- Keep the existing "roles self read" policy for authenticated reads.
REVOKE ALL ON TABLE public.user_roles FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.user_roles FROM authenticated;
GRANT SELECT ON TABLE public.user_roles TO authenticated;

NOTIFY pgrst, 'reload schema';
