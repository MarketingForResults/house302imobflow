CREATE TABLE IF NOT EXISTS public.backup_schedules (
  id boolean PRIMARY KEY DEFAULT true,
  enabled boolean NOT NULL DEFAULT false,
  frequency text NOT NULL DEFAULT 'daily',
  run_at text NOT NULL DEFAULT '02:00',
  weekday integer,
  month_day integer,
  retention_days integer NOT NULL DEFAULT 30,
  next_run_at timestamptz,
  last_run_at timestamptz,
  last_status text,
  last_error text,
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT backup_schedules_frequency_check CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  CONSTRAINT backup_schedules_run_at_check CHECK (run_at ~ '^[0-2][0-9]:[0-5][0-9]$'),
  CONSTRAINT backup_schedules_weekday_check CHECK (weekday IS NULL OR weekday BETWEEN 0 AND 6),
  CONSTRAINT backup_schedules_month_day_check CHECK (month_day IS NULL OR month_day BETWEEN 1 AND 28),
  CONSTRAINT backup_schedules_retention_days_check CHECK (retention_days BETWEEN 1 AND 3650),
  CONSTRAINT backup_schedules_last_status_check CHECK (last_status IS NULL OR last_status IN ('success', 'error', 'skipped'))
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.backup_schedules TO authenticated;
GRANT ALL ON public.backup_schedules TO service_role;
ALTER TABLE public.backup_schedules ENABLE ROW LEVEL SECURITY;
CREATE POLICY "backup schedules prepared master access" ON public.backup_schedules FOR ALL TO authenticated
USING ((select public.is_master_operator((select auth.uid()))))
WITH CHECK ((select public.is_master_operator((select auth.uid()))));
INSERT INTO public.backup_schedules(id) VALUES(true) ON CONFLICT(id) DO NOTHING;
ALTER TABLE public.property_inspections ADD COLUMN IF NOT EXISTS report_released_at timestamptz, ADD COLUMN IF NOT EXISTS report_released_by uuid;
CREATE INDEX IF NOT EXISTS property_inspections_report_released_by_idx ON public.property_inspections(report_released_by);
CREATE OR REPLACE FUNCTION public.guard_property_inspection_final_opinion()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF (TG_OP = 'INSERT' AND (NEW.review_notes IS NOT NULL OR NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL))
     OR (TG_OP = 'UPDATE' AND (OLD.review_notes IS DISTINCT FROM NEW.review_notes OR OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at)) THEN
    IF NOT public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN
      RAISE EXCEPTION 'Somente administradores podem alterar o parecer final da vistoria';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guard_property_inspection_final_opinion() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER guard_property_inspection_final_opinion BEFORE INSERT OR UPDATE ON public.property_inspections FOR EACH ROW EXECUTE FUNCTION public.guard_property_inspection_final_opinion();
NOTIFY pgrst, 'reload schema';