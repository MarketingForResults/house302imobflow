-- Independent, immutable report history: one issued report per inspection execution.
CREATE SEQUENCE IF NOT EXISTS public.inspection_report_number_seq;

CREATE TABLE IF NOT EXISTS public.inspection_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  report_number text NOT NULL UNIQUE DEFAULT (
    'LAU-' || to_char(now(), 'YYYY') || '-' ||
    lpad(nextval('public.inspection_report_number_seq')::text, 6, '0')
  ),
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
  appointment_id uuid REFERENCES public.inspection_appointments(id) ON DELETE RESTRICT,
  assigned_broker_id uuid NOT NULL REFERENCES public.brokers(id) ON DELETE RESTRICT,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE RESTRICT,
  report_data jsonb NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspection_reports_data_object CHECK (jsonb_typeof(report_data) = 'object'),
  CONSTRAINT inspection_reports_data_size CHECK (pg_column_size(report_data) <= 1048576)
);

CREATE INDEX IF NOT EXISTS inspection_reports_property_issued_idx
  ON public.inspection_reports(property_id, issued_at DESC);
CREATE INDEX IF NOT EXISTS inspection_reports_appointment_idx
  ON public.inspection_reports(appointment_id);
CREATE INDEX IF NOT EXISTS inspection_reports_broker_issued_idx
  ON public.inspection_reports(assigned_broker_id, issued_at DESC);

ALTER TABLE public.inspection_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inspection_reports FROM PUBLIC, anon;
GRANT SELECT, INSERT ON public.inspection_reports TO authenticated;
GRANT ALL ON public.inspection_reports TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.inspection_report_number_seq TO authenticated, service_role;

DROP POLICY IF EXISTS "inspection reports staff read" ON public.inspection_reports;
CREATE POLICY "inspection reports staff read"
  ON public.inspection_reports FOR SELECT TO authenticated
  USING (public.can_schedule_inspection(property_id, assigned_broker_id));

DROP POLICY IF EXISTS "inspection reports staff issue" ON public.inspection_reports;
CREATE POLICY "inspection reports staff issue"
  ON public.inspection_reports FOR INSERT TO authenticated
  WITH CHECK (
    created_by = (select auth.uid())
    AND public.can_schedule_inspection(property_id, assigned_broker_id)
    AND (
      appointment_id IS NULL
      OR EXISTS (
        SELECT 1 FROM public.inspection_appointments a
        WHERE a.id = appointment_id
          AND a.property_id = inspection_reports.property_id
          AND a.assigned_broker_id = inspection_reports.assigned_broker_id
      )
    )
  );

CREATE OR REPLACE FUNCTION public.guard_inspection_report_immutable()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RAISE EXCEPTION 'Laudos emitidos são imutáveis. Emita um novo laudo para registrar correções.';
END;
$$;

DROP TRIGGER IF EXISTS inspection_reports_immutable ON public.inspection_reports;
CREATE TRIGGER inspection_reports_immutable
  BEFORE UPDATE OR DELETE ON public.inspection_reports
  FOR EACH ROW EXECUTE FUNCTION public.guard_inspection_report_immutable();

NOTIFY pgrst, 'reload schema';
