CREATE OR REPLACE FUNCTION public.can_schedule_inspection(_property_id uuid, _broker_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT public.has_any_role((select auth.uid()),array['master','admin']) OR (public.has_role((select auth.uid()),'broker') AND EXISTS(SELECT 1 FROM public.brokers b WHERE b.id=_broker_id AND (b.user_id=(select auth.uid()) OR EXISTS(SELECT 1 FROM public.portal_access_links l WHERE l.broker_id=b.id AND l.user_id=(select auth.uid()) AND l.role='broker' AND l.revoked_at IS NULL)) AND (EXISTS(SELECT 1 FROM public.properties p WHERE p.id=_property_id AND p.broker_id=b.id) OR EXISTS(SELECT 1 FROM public.rental_contracts r WHERE r.property_id=_property_id AND r.broker_id=b.id) OR EXISTS(SELECT 1 FROM public.sale_contracts s WHERE s.property_id=_property_id AND s.broker_id=b.id)))); $$;
REVOKE ALL ON FUNCTION public.can_schedule_inspection(uuid,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.can_schedule_inspection(uuid,uuid) TO authenticated,service_role;
CREATE TABLE public.inspection_appointments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), property_id uuid NOT NULL REFERENCES public.properties(id), rental_contract_id uuid REFERENCES public.rental_contracts(id), sale_contract_id uuid REFERENCES public.sale_contracts(id), assigned_broker_id uuid NOT NULL REFERENCES public.brokers(id), requested_by uuid NOT NULL DEFAULT auth.uid(), created_by uuid NOT NULL DEFAULT auth.uid(), purpose text NOT NULL DEFAULT 'periodic', status text NOT NULL DEFAULT 'requested', scheduled_at timestamptz NOT NULL, reminder_minutes integer NOT NULL DEFAULT 60, notes text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(status IN ('requested','scheduled','completed','cancelled')), CHECK(purpose IN ('periodic','entry','exit','sale')), CHECK(reminder_minutes IN (0,15,30,60,120,1440)), CHECK(NOT (rental_contract_id IS NOT NULL AND sale_contract_id IS NOT NULL)), CHECK(length(notes)<=4000)
);
GRANT SELECT,INSERT,UPDATE ON public.inspection_appointments TO authenticated;
GRANT ALL ON public.inspection_appointments TO service_role;
ALTER TABLE public.inspection_appointments ENABLE ROW LEVEL SECURITY;
CREATE INDEX inspection_appointments_property_idx ON public.inspection_appointments(property_id);
CREATE INDEX inspection_appointments_rental_idx ON public.inspection_appointments(rental_contract_id);
CREATE INDEX inspection_appointments_sale_idx ON public.inspection_appointments(sale_contract_id);
CREATE INDEX inspection_appointments_broker_date_idx ON public.inspection_appointments(assigned_broker_id,scheduled_at);
CREATE INDEX inspection_appointments_requester_date_idx ON public.inspection_appointments(requested_by,scheduled_at);
CREATE INDEX inspection_appointments_creator_idx ON public.inspection_appointments(created_by);
CREATE POLICY "participants read appointments" ON public.inspection_appointments FOR SELECT TO authenticated USING (public.can_schedule_inspection(property_id,assigned_broker_id) OR requested_by=(select auth.uid()) OR (public.has_any_role((select auth.uid()),array['owner','tenant']) AND public.can_access_property((select auth.uid()),property_id)));
CREATE POLICY "linked participants create appointments" ON public.inspection_appointments FOR INSERT TO authenticated WITH CHECK (created_by=(select auth.uid()) AND requested_by=(select auth.uid()) AND (public.can_schedule_inspection(property_id,assigned_broker_id) OR (status='requested' AND public.has_any_role((select auth.uid()),array['owner','tenant']) AND public.can_access_property((select auth.uid()),property_id))));
CREATE POLICY "responsible staff update appointments" ON public.inspection_appointments FOR UPDATE TO authenticated USING (public.can_schedule_inspection(property_id,assigned_broker_id)) WITH CHECK (public.can_schedule_inspection(property_id,assigned_broker_id));
CREATE OR REPLACE FUNCTION public.guard_inspection_appointment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE responsible uuid; is_admin boolean := public.has_any_role(auth.uid(),array['master','admin']);
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Entre na sua conta para agendar uma vistoria'; END IF;
 IF TG_OP='UPDATE' AND (NEW.created_by IS DISTINCT FROM OLD.created_by OR NEW.requested_by IS DISTINCT FROM OLD.requested_by OR NEW.property_id IS DISTINCT FROM OLD.property_id OR NEW.rental_contract_id IS DISTINCT FROM OLD.rental_contract_id OR NEW.sale_contract_id IS DISTINCT FROM OLD.sale_contract_id) THEN RAISE EXCEPTION 'Os vínculos da vistoria não podem ser alterados'; END IF;
 IF TG_OP='INSERT' THEN NEW.created_by:=auth.uid(); NEW.requested_by:=auth.uid(); END IF;
 SELECT broker_id INTO responsible FROM public.properties WHERE id=NEW.property_id;
 IF NEW.rental_contract_id IS NOT NULL THEN
 SELECT coalesce(broker_id,responsible) INTO responsible FROM public.rental_contracts WHERE id=NEW.rental_contract_id AND property_id=NEW.property_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Contrato de aluguel não pertence ao imóvel'; END IF;
 END IF;
 IF NEW.sale_contract_id IS NOT NULL THEN
 SELECT coalesce(broker_id,responsible) INTO responsible FROM public.sale_contracts WHERE id=NEW.sale_contract_id AND property_id=NEW.property_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Contrato de venda não pertence ao imóvel'; END IF;
 END IF;
 IF NOT is_admin AND NEW.assigned_broker_id IS DISTINCT FROM responsible THEN RAISE EXCEPTION 'A vistoria deve ser destinada ao corretor vinculado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.brokers WHERE id=NEW.assigned_broker_id AND active) THEN RAISE EXCEPTION 'Selecione um corretor ativo'; END IF;
 IF (TG_OP='INSERT' OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at) AND NEW.scheduled_at<=now() THEN RAISE EXCEPTION 'Escolha uma data futura'; END IF;
 IF NOT public.can_schedule_inspection(NEW.property_id,NEW.assigned_broker_id) AND NEW.status<>'requested' THEN RAISE EXCEPTION 'Somente administradores e corretores vinculados podem confirmar a vistoria'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END; $$;
CREATE TRIGGER guard_inspection_appointment BEFORE INSERT OR UPDATE ON public.inspection_appointments FOR EACH ROW EXECUTE FUNCTION public.guard_inspection_appointment();
CREATE OR REPLACE FUNCTION public.inspection_appointment_options() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; is_admin boolean := public.has_any_role(auth.uid(),array['master','admin']);
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(),array['master','admin','broker','owner','tenant']) THEN RAISE EXCEPTION 'Acesso não permitido'; END IF;
 SELECT jsonb_build_object('properties',coalesce((SELECT jsonb_agg(t) FROM (SELECT p.id,p.code,p.title,p.address,p.broker_id FROM public.properties p WHERE is_admin OR public.can_schedule_inspection(p.id,p.broker_id) OR (public.has_any_role(auth.uid(),array['owner','tenant']) AND public.can_access_property(auth.uid(),p.id)) ORDER BY p.code LIMIT 500) t),'[]'::jsonb),
 'contracts',coalesce((SELECT jsonb_agg(t) FROM (SELECT r.id,r.code,r.property_id,coalesce(r.broker_id,p.broker_id) AS broker_id,'rental' AS kind,r.status::text AS status FROM public.rental_contracts r JOIN public.properties p ON p.id=r.property_id WHERE is_admin OR public.can_schedule_inspection(p.id,coalesce(r.broker_id,p.broker_id)) OR (public.has_any_role(auth.uid(),array['owner','tenant']) AND public.can_access_rental_contract(auth.uid(),r.id)) UNION ALL SELECT s.id,s.code,s.property_id,coalesce(s.broker_id,p.broker_id),'sale',s.status FROM public.sale_contracts s JOIN public.properties p ON p.id=s.property_id WHERE is_admin OR public.can_schedule_inspection(p.id,coalesce(s.broker_id,p.broker_id)) OR (public.has_role(auth.uid(),'owner') AND EXISTS(SELECT 1 FROM public.portal_access_links l WHERE l.user_id=auth.uid() AND l.client_id=s.seller_client_id AND l.role='owner' AND l.revoked_at IS NULL)) LIMIT 500) t),'[]'::jsonb),
 'brokers',coalesce((SELECT jsonb_agg(t) FROM (SELECT b.id,b.full_name FROM public.brokers b WHERE b.active AND (is_admin OR EXISTS(SELECT 1 FROM public.properties p WHERE p.broker_id=b.id AND public.can_access_property(auth.uid(),p.id)) OR EXISTS(SELECT 1 FROM public.rental_contracts r WHERE r.broker_id=b.id AND public.can_access_rental_contract(auth.uid(),r.id))) ORDER BY b.full_name LIMIT 500) t),'[]'::jsonb)) INTO result;
 RETURN result;
END; $$;
REVOKE ALL ON FUNCTION public.inspection_appointment_options() FROM public,anon;
GRANT EXECUTE ON FUNCTION public.inspection_appointment_options() TO authenticated,service_role;