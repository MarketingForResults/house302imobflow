-- Role lookups are needed by authenticated policies, never by anonymous callers.
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_any_role(uuid, text[]) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_staff(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_finance_user(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_operational_user(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_master_operator(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_security_operator(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_any_role(uuid, text[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_staff(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_finance_user(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_operational_user(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_master_operator(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_security_operator(uuid) TO authenticated, service_role;

-- Signature state is written only by the authenticated server-side provider flow.
DROP POLICY IF EXISTS "document signatures manage staff" ON public.document_signatures;
REVOKE INSERT, UPDATE, DELETE ON public.document_signatures FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.document_signatures TO authenticated;
GRANT ALL ON public.document_signatures TO service_role;

CREATE OR REPLACE FUNCTION public.guard_capture_partner_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.registration_status <> 'pending' AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem aprovar ou rejeitar parceiros';
  END IF;
  IF NEW.active AND NEW.registration_status <> 'approved' THEN
    RAISE EXCEPTION 'Somente parceiros aprovados podem ser ativados';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.registration_status IS DISTINCT FROM NEW.registration_status AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem aprovar ou rejeitar parceiros';
  END IF;
  IF ((TG_OP = 'INSERT' AND NEW.active) OR (TG_OP = 'UPDATE' AND OLD.active IS DISTINCT FROM NEW.active))
     AND NOT public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN
    RAISE EXCEPTION 'Somente administradores podem alterar a disponibilidade de parceiros';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_property_inspection_review()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status)
     AND NEW.status IN ('approved','rejected')
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem aprovar ou rejeitar vistorias';
  END IF;
  IF (TG_OP = 'INSERT' AND (NEW.review_notes IS NOT NULL OR NEW.reviewed_by IS NOT NULL OR NEW.reviewed_at IS NOT NULL))
     OR (TG_OP = 'UPDATE' AND (OLD.review_notes IS DISTINCT FROM NEW.review_notes OR OLD.reviewed_by IS DISTINCT FROM NEW.reviewed_by OR OLD.reviewed_at IS DISTINCT FROM NEW.reviewed_at)) THEN
    IF NOT public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN
      RAISE EXCEPTION 'Somente administradores podem alterar o parecer final da vistoria';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_property_workflow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF (TG_OP = 'INSERT' OR OLD.workflow_status IS DISTINCT FROM NEW.workflow_status)
     AND NEW.workflow_status IN ('inspection_pending','ready_to_publish','rejected')
     AND NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Somente administradores podem aprovar ou rejeitar imoveis';
  END IF;
  IF (TG_OP = 'INSERT' AND (NEW.admin_review_notes IS NOT NULL OR NEW.admin_reviewed_by IS NOT NULL OR NEW.admin_reviewed_at IS NOT NULL))
     OR (TG_OP = 'UPDATE' AND (OLD.admin_review_notes IS DISTINCT FROM NEW.admin_review_notes OR OLD.admin_reviewed_by IS DISTINCT FROM NEW.admin_reviewed_by OR OLD.admin_reviewed_at IS DISTINCT FROM NEW.admin_reviewed_at)) THEN
    IF NOT public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN
      RAISE EXCEPTION 'Somente administradores podem alterar o parecer administrativo do imovel';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.guard_rental_contract_admin_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE had_discount boolean;
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN RETURN NEW; END IF;

  IF TG_OP = 'UPDATE'
     AND (OLD.homologation_status IS DISTINCT FROM NEW.homologation_status OR OLD.archived_at IS DISTINCT FROM NEW.archived_at)
     AND NOT public.has_any_role(auth.uid(), ARRAY['master','admin','manager']) THEN
    RAISE EXCEPTION 'Somente administradores ou gestores podem homologar e arquivar contratos';
  END IF;

  IF NOT public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN
    IF TG_OP = 'INSERT' THEN
      IF coalesce(NEW.discount_type, 'none') <> 'none'
         OR coalesce(NEW.discount_value, 0) <> 0
         OR coalesce(NEW.discount_amount, 0) <> 0
         OR NEW.monthly_rent IS DISTINCT FROM coalesce(NEW.gross_monthly_rent, NEW.monthly_rent) THEN
        RAISE EXCEPTION 'Somente administradores podem aplicar descontos no aluguel';
      END IF;
    ELSE
      had_discount := coalesce(OLD.discount_type, 'none') <> 'none'
        OR coalesce(OLD.discount_value, 0) <> 0
        OR coalesce(OLD.discount_amount, 0) <> 0
        OR OLD.monthly_rent IS DISTINCT FROM coalesce(OLD.gross_monthly_rent, OLD.monthly_rent);
      IF had_discount THEN
        IF NEW.discount_type IS DISTINCT FROM OLD.discount_type
           OR NEW.discount_value IS DISTINCT FROM OLD.discount_value
           OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
           OR NEW.gross_monthly_rent IS DISTINCT FROM OLD.gross_monthly_rent
           OR NEW.monthly_rent IS DISTINCT FROM OLD.monthly_rent THEN
          RAISE EXCEPTION 'Somente administradores podem alterar o desconto do aluguel';
        END IF;
      ELSIF coalesce(NEW.discount_type, 'none') <> 'none'
         OR coalesce(NEW.discount_value, 0) <> 0
         OR coalesce(NEW.discount_amount, 0) <> 0
         OR NEW.monthly_rent IS DISTINCT FROM coalesce(NEW.gross_monthly_rent, NEW.monthly_rent) THEN
        RAISE EXCEPTION 'Somente administradores podem aplicar descontos no aluguel';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS guard_rental_contract_admin_fields ON public.rental_contracts;
CREATE TRIGGER guard_rental_contract_admin_fields
BEFORE INSERT OR UPDATE ON public.rental_contracts
FOR EACH ROW EXECUTE FUNCTION public.guard_rental_contract_admin_fields();

CREATE OR REPLACE FUNCTION public.guard_sale_contract_discount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE had_discount boolean;
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF coalesce(NEW.discount_type, 'none') <> 'none'
       OR coalesce(NEW.discount_value, 0) <> 0
       OR coalesce(NEW.discount_amount, 0) <> 0
       OR NEW.total_amount IS DISTINCT FROM coalesce(NEW.gross_total_amount, NEW.total_amount) THEN
      RAISE EXCEPTION 'Somente administradores podem aplicar descontos na venda';
    END IF;
  ELSE
    had_discount := coalesce(OLD.discount_type, 'none') <> 'none'
      OR coalesce(OLD.discount_value, 0) <> 0
      OR coalesce(OLD.discount_amount, 0) <> 0
      OR OLD.total_amount IS DISTINCT FROM coalesce(OLD.gross_total_amount, OLD.total_amount);
    IF had_discount THEN
      IF NEW.discount_type IS DISTINCT FROM OLD.discount_type
         OR NEW.discount_value IS DISTINCT FROM OLD.discount_value
         OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
         OR NEW.gross_total_amount IS DISTINCT FROM OLD.gross_total_amount
         OR NEW.total_amount IS DISTINCT FROM OLD.total_amount THEN
        RAISE EXCEPTION 'Somente administradores podem alterar o desconto da venda';
      END IF;
    ELSIF coalesce(NEW.discount_type, 'none') <> 'none'
       OR coalesce(NEW.discount_value, 0) <> 0
       OR coalesce(NEW.discount_amount, 0) <> 0
       OR NEW.total_amount IS DISTINCT FROM coalesce(NEW.gross_total_amount, NEW.total_amount) THEN
      RAISE EXCEPTION 'Somente administradores podem aplicar descontos na venda';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS guard_sale_contract_discount ON public.sale_contracts;
CREATE TRIGGER guard_sale_contract_discount
BEFORE INSERT OR UPDATE ON public.sale_contracts
FOR EACH ROW EXECUTE FUNCTION public.guard_sale_contract_discount();

CREATE OR REPLACE FUNCTION public.guard_sale_payment_discount()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE had_discount boolean;
BEGIN
  IF coalesce(auth.role(), '') = 'service_role' THEN RETURN NEW; END IF;
  IF public.has_any_role(auth.uid(), ARRAY['master','admin']) THEN RETURN NEW; END IF;

  IF TG_OP = 'INSERT' THEN
    IF coalesce(NEW.discount_type, 'none') <> 'none'
       OR coalesce(NEW.discount_value, 0) <> 0
       OR coalesce(NEW.discount_amount, 0) <> 0
       OR NEW.amount_due IS DISTINCT FROM coalesce(NEW.gross_amount_due, NEW.amount_due) THEN
      RAISE EXCEPTION 'Somente administradores podem aplicar descontos nas parcelas da venda';
    END IF;
  ELSE
    had_discount := coalesce(OLD.discount_type, 'none') <> 'none'
      OR coalesce(OLD.discount_value, 0) <> 0
      OR coalesce(OLD.discount_amount, 0) <> 0
      OR OLD.amount_due IS DISTINCT FROM coalesce(OLD.gross_amount_due, OLD.amount_due);
    IF had_discount THEN
      IF NEW.discount_type IS DISTINCT FROM OLD.discount_type
         OR NEW.discount_value IS DISTINCT FROM OLD.discount_value
         OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount
         OR NEW.gross_amount_due IS DISTINCT FROM OLD.gross_amount_due
         OR NEW.amount_due IS DISTINCT FROM OLD.amount_due THEN
        RAISE EXCEPTION 'Somente administradores podem alterar o desconto da parcela';
      END IF;
    ELSIF coalesce(NEW.discount_type, 'none') <> 'none'
       OR coalesce(NEW.discount_value, 0) <> 0
       OR coalesce(NEW.discount_amount, 0) <> 0
       OR NEW.amount_due IS DISTINCT FROM coalesce(NEW.gross_amount_due, NEW.amount_due) THEN
      RAISE EXCEPTION 'Somente administradores podem aplicar descontos nas parcelas da venda';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS guard_sale_payment_discount ON public.sale_payments;
CREATE TRIGGER guard_sale_payment_discount
BEFORE INSERT OR UPDATE ON public.sale_payments
FOR EACH ROW EXECUTE FUNCTION public.guard_sale_payment_discount();

CREATE OR REPLACE FUNCTION public.generate_rental_payments(_contract_id uuid, _months integer DEFAULT 12)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE c public.rental_contracts%ROWTYPE; i int; next_ref date; last_ref date; inserted int := 0; due date; last_day_of_month int; effective_day int;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado para gerar mensalidades';
  END IF;
  IF _months IS NULL OR _months < 1 OR _months > 120 THEN
    RAISE EXCEPTION 'Informe uma quantidade de meses entre 1 e 120';
  END IF;
  SELECT * INTO c FROM public.rental_contracts WHERE id=_contract_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Contrato nao encontrado'; END IF;
  SELECT max(reference_month) INTO last_ref FROM public.rental_payments WHERE contract_id=_contract_id AND payment_kind='rent';
  IF last_ref IS NULL THEN next_ref := date_trunc('month', c.start_date)::date; ELSE next_ref := (last_ref + interval '1 month')::date; END IF;
  FOR i IN 1.._months LOOP
    last_day_of_month := extract(day from (next_ref + interval '1 month - 1 day'))::int;
    effective_day := least(coalesce(c.due_day,5), last_day_of_month);
    due := make_date(extract(year from next_ref)::int, extract(month from next_ref)::int, effective_day);
    BEGIN
      INSERT INTO public.rental_payments(contract_id, reference_month, due_date, amount_due, gross_amount_due, discount_type, discount_value, discount_amount, payment_kind)
      VALUES (_contract_id, next_ref, due, c.monthly_rent, COALESCE(c.gross_monthly_rent,c.monthly_rent), COALESCE(c.discount_type,'none'), COALESCE(c.discount_value,0), COALESCE(c.discount_amount,0), 'rent');
      inserted := inserted + 1;
    EXCEPTION WHEN unique_violation THEN NULL; END;
    next_ref := (next_ref + interval '1 month')::date;
  END LOOP;
  RETURN inserted;
END;
$function$;

CREATE OR REPLACE FUNCTION public.generate_sale_installments(_contract_id uuid, _months integer DEFAULT NULL::integer)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  c public.sale_contracts%ROWTYPE;
  i int;
  total int;
  next_due date;
  inserted int := 0;
  per_amount numeric(14,2);
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_operational_user(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado para gerar parcelas da venda';
  END IF;
  SELECT * INTO c FROM public.sale_contracts WHERE id = _contract_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Contrato de venda nao encontrado'; END IF;
  total := COALESCE(_months, c.installments_count, 0);
  IF total <= 0 THEN RETURN 0; END IF;
  IF total > 600 THEN RAISE EXCEPTION 'A quantidade maxima de parcelas e 600'; END IF;
  per_amount := COALESCE(c.installment_amount,
                ROUND((c.total_amount - COALESCE(c.down_payment_amount,0)) / total, 2));
  next_due := COALESCE(c.first_installment_date, (c.contract_date + INTERVAL '1 month')::date);

  FOR i IN 1..total LOOP
    BEGIN
      INSERT INTO public.sale_payments(contract_id, installment_number, description, due_date, amount_due)
      VALUES (_contract_id, i, 'Parcela ' || i || '/' || total, next_due, per_amount);
      inserted := inserted + 1;
    EXCEPTION WHEN unique_violation THEN NULL; END;
    next_due := (next_due + interval '1 month')::date;
  END LOOP;
  RETURN inserted;
END
$function$;

CREATE OR REPLACE FUNCTION public.mark_late_rental_payments()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE updated int;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_staff(auth.uid()) THEN
    RAISE EXCEPTION 'Acesso negado para atualizar pagamentos em atraso';
  END IF;
  UPDATE public.rental_payments
  SET status = 'late'
  WHERE status = 'pending' AND due_date < CURRENT_DATE;
  GET DIAGNOSTICS updated = ROW_COUNT;
  RETURN updated;
END;
$function$;

REVOKE ALL ON FUNCTION public.generate_rental_payments(uuid, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.generate_sale_installments(uuid, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_late_rental_payments() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.generate_rental_payments(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.generate_sale_installments(uuid, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_late_rental_payments() TO authenticated, service_role;

NOTIFY pgrst, 'reload schema';