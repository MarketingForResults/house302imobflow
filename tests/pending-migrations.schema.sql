-- Read-only checks against the applied database; every result must be true.
SELECT
  (SELECT count(*) = 7 FROM pg_enum WHERE enumtypid = 'public.document_status'::regtype AND enumlabel IN ('issued','sent','created','pending','viewed','rejected','pending_approval')) AS document_statuses_present,
  (SELECT count(*) = 2 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = 'property_inspections' AND column_name IN ('report_released_at','report_released_by')) AS report_release_columns_present,
  EXISTS (SELECT 1 FROM public.document_kinds WHERE id = 'inspection_report' AND system_kind) AS report_kind_present,
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.backup_schedules'::regclass) AS backup_rls_enabled,
  (SELECT count(*) = 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'backup_schedules') AS backup_policy_consolidated,
  NOT has_table_privilege('anon', 'public.backup_schedules', 'SELECT') AS backup_anon_denied,
  EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = 'public.property_inspections'::regclass AND tgname = 'guard_property_inspection_final_opinion' AND tgenabled = 'O') AS final_opinion_guard_preserved,
  (SELECT pg_get_functiondef('public.can_access_rental_contract(uuid,uuid)'::regprocedure) LIKE '%_user_id = (select auth.uid()) AND%') AS rental_access_identity_guard_present,
  (SELECT pg_get_constraintdef(oid) LIKE '%<= 31%' FROM pg_constraint WHERE conrelid = 'public.rental_contracts'::regclass AND conname = 'rental_contracts_due_day_check') AS rental_due_day_31_present;