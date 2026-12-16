DROP POLICY IF EXISTS "backup schedules prepared master access" ON public.backup_schedules;
DROP POLICY IF EXISTS "backup schedules managed by master" ON public.backup_schedules;
CREATE POLICY "backup schedules managed by master" ON public.backup_schedules FOR ALL TO authenticated
USING ((select public.is_master_operator((select auth.uid()))))
WITH CHECK ((select public.is_master_operator((select auth.uid()))));
CREATE INDEX IF NOT EXISTS backup_schedules_updated_by_idx ON public.backup_schedules(updated_by);
NOTIFY pgrst, 'reload schema';