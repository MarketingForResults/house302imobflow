REVOKE ALL ON public.backup_schedules FROM PUBLIC,anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.backup_schedules TO authenticated;
GRANT ALL ON public.backup_schedules TO service_role;
NOTIFY pgrst,'reload schema';