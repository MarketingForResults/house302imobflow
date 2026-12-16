ALTER TABLE public.property_inspections
  ADD COLUMN IF NOT EXISTS report_released_at timestamptz,
  ADD COLUMN IF NOT EXISTS report_released_by uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.guard_property_inspection_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  release_fields_changed boolean := false;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    release_fields_changed :=
      OLD.report_released_at IS DISTINCT FROM NEW.report_released_at
      OR OLD.report_released_by IS DISTINCT FROM NEW.report_released_by;
  END IF;

  IF (
    TG_OP = 'INSERT'
    OR OLD.status IS DISTINCT FROM NEW.status
  )
  AND NEW.status IN ('approved', 'rejected')
  AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem aprovar ou rejeitar vistorias';
  END IF;

  IF release_fields_changed
    AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem liberar o laudo da vistoria';
  END IF;

  IF TG_OP = 'INSERT'
    AND NEW.report_released_at IS NOT NULL
    AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem liberar o laudo da vistoria';
  END IF;

  IF NEW.report_released_at IS NOT NULL
    AND NEW.status NOT IN ('approved', 'rejected') THEN
    RAISE EXCEPTION 'O laudo só pode ser liberado após aprovação ou reprovação da vistoria';
  END IF;

  IF TG_OP = 'UPDATE'
    AND OLD.report_released_at IS NOT NULL
    AND (
      OLD.status IS DISTINCT FROM NEW.status
      OR OLD.scheduled_at IS DISTINCT FROM NEW.scheduled_at
      OR OLD.contact_notes IS DISTINCT FROM NEW.contact_notes
      OR OLD.technical_notes IS DISTINCT FROM NEW.technical_notes
      OR OLD.review_notes IS DISTINCT FROM NEW.review_notes
    ) THEN
    NEW.report_released_at := NULL;
    NEW.report_released_by := NULL;
  END IF;

  RETURN NEW;
END;
$$;

INSERT INTO public.document_kinds (id, label, system_kind, sort_order)
VALUES ('inspection_report', 'Laudo de vistoria', true, 15)
ON CONFLICT (id) DO UPDATE
SET label = EXCLUDED.label,
    system_kind = true,
    sort_order = EXCLUDED.sort_order;

NOTIFY pgrst, 'reload schema';
