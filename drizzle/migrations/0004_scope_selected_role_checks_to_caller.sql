CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (_user_id = (select auth.uid()) OR (select auth.role()) = 'service_role') AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role); $$;

CREATE OR REPLACE FUNCTION public.has_any_role(_user_id uuid, _roles text[])
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (_user_id = (select auth.uid()) OR (select auth.role()) = 'service_role') AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text = any(_roles)) OR (('master' = any(_roles) OR 'admin' = any(_roles)) AND lower(coalesce(auth.jwt() ->> 'email', '')) = 'house302imob@gmail.com')); $$;

CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (_user_id = (select auth.uid()) OR (select auth.role()) = 'service_role') AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('master','admin','manager','financial','broker')) OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'house302imob@gmail.com'); $$;

CREATE OR REPLACE FUNCTION public.is_finance_user(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (_user_id = (select auth.uid()) OR (select auth.role()) = 'service_role') AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('admin','manager','financial')); $$;

CREATE OR REPLACE FUNCTION public.is_operational_user(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT (_user_id = (select auth.uid()) OR (select auth.role()) = 'service_role') AND (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role::text IN ('master','admin','manager','broker')) OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'house302imob@gmail.com'); $$;

CREATE OR REPLACE FUNCTION public.is_master_operator(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT public.has_any_role(_user_id, array['master','admin']); $$;

CREATE OR REPLACE FUNCTION public.is_security_operator(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $$ SELECT public.has_any_role(_user_id, array['master','it_support','admin']); $$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role), public.has_any_role(uuid, text[]), public.is_staff(uuid), public.is_finance_user(uuid), public.is_operational_user(uuid), public.is_master_operator(uuid), public.is_security_operator(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role), public.has_any_role(uuid, text[]), public.is_staff(uuid), public.is_finance_user(uuid), public.is_operational_user(uuid), public.is_master_operator(uuid), public.is_security_operator(uuid) TO authenticated, service_role;
NOTIFY pgrst, 'reload schema';