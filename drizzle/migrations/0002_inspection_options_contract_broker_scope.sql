CREATE OR REPLACE FUNCTION public.inspection_appointment_options() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; is_admin boolean := public.has_any_role(auth.uid(),array['master','admin']);
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_any_role(auth.uid(),array['master','admin','broker','owner','tenant']) THEN RAISE EXCEPTION 'Acesso não permitido'; END IF;
 WITH allowed_properties AS (
 SELECT p.id,p.code,p.title,p.address,p.broker_id FROM public.properties p WHERE is_admin OR public.can_schedule_inspection(p.id,p.broker_id) OR EXISTS(SELECT 1 FROM public.rental_contracts r WHERE r.property_id=p.id AND public.can_schedule_inspection(p.id,r.broker_id)) OR EXISTS(SELECT 1 FROM public.sale_contracts s WHERE s.property_id=p.id AND public.can_schedule_inspection(p.id,s.broker_id)) OR (public.has_any_role(auth.uid(),array['owner','tenant']) AND public.can_access_property(auth.uid(),p.id)) ORDER BY p.code LIMIT 500
 ), allowed_contracts AS (
 SELECT r.id,r.code,r.property_id,coalesce(r.broker_id,p.broker_id) AS broker_id,'rental' AS kind,r.status::text AS status FROM public.rental_contracts r JOIN public.properties p ON p.id=r.property_id WHERE is_admin OR public.can_schedule_inspection(p.id,coalesce(r.broker_id,p.broker_id)) OR (public.has_any_role(auth.uid(),array['owner','tenant']) AND public.can_access_rental_contract(auth.uid(),r.id))
 UNION ALL SELECT s.id,s.code,s.property_id,coalesce(s.broker_id,p.broker_id),'sale',s.status FROM public.sale_contracts s JOIN public.properties p ON p.id=s.property_id WHERE is_admin OR public.can_schedule_inspection(p.id,coalesce(s.broker_id,p.broker_id)) OR (public.has_role(auth.uid(),'owner') AND EXISTS(SELECT 1 FROM public.portal_access_links l WHERE l.user_id=auth.uid() AND l.client_id=s.seller_client_id AND l.role='owner' AND l.revoked_at IS NULL)) LIMIT 500
 )
 SELECT jsonb_build_object('properties',coalesce((SELECT jsonb_agg(p) FROM allowed_properties p),'[]'::jsonb),'contracts',coalesce((SELECT jsonb_agg(c) FROM allowed_contracts c),'[]'::jsonb),'brokers',coalesce((SELECT jsonb_agg(b) FROM (SELECT id,full_name FROM public.brokers WHERE active AND (is_admin OR id IN (SELECT broker_id FROM allowed_properties) OR id IN (SELECT broker_id FROM allowed_contracts)) ORDER BY full_name LIMIT 500) b),'[]'::jsonb)) INTO result;
 RETURN result;
END; $$;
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
 IF NOT public.can_schedule_inspection(NEW.property_id,NEW.assigned_broker_id) AND NOT public.can_access_rental_contract(auth.uid(),NEW.rental_contract_id) THEN RAISE EXCEPTION 'Contrato de aluguel não vinculado ao seu acesso'; END IF;
 END IF;
 IF NEW.sale_contract_id IS NOT NULL THEN
 SELECT coalesce(broker_id,responsible) INTO responsible FROM public.sale_contracts WHERE id=NEW.sale_contract_id AND property_id=NEW.property_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Contrato de venda não pertence ao imóvel'; END IF;
 IF NOT public.can_schedule_inspection(NEW.property_id,NEW.assigned_broker_id) AND NOT EXISTS(SELECT 1 FROM public.sale_contracts s JOIN public.portal_access_links l ON l.client_id=s.seller_client_id WHERE s.id=NEW.sale_contract_id AND l.user_id=auth.uid() AND l.role='owner' AND l.revoked_at IS NULL) THEN RAISE EXCEPTION 'Contrato de venda não vinculado ao seu acesso'; END IF;
 END IF;
 IF NOT is_admin AND NEW.assigned_broker_id IS DISTINCT FROM responsible THEN RAISE EXCEPTION 'A vistoria deve ser destinada ao corretor vinculado'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.brokers WHERE id=NEW.assigned_broker_id AND active) THEN RAISE EXCEPTION 'Selecione um corretor ativo'; END IF;
 IF (TG_OP='INSERT' OR NEW.scheduled_at IS DISTINCT FROM OLD.scheduled_at) AND NEW.scheduled_at<=now() THEN RAISE EXCEPTION 'Escolha uma data futura'; END IF;
 IF NOT public.can_schedule_inspection(NEW.property_id,NEW.assigned_broker_id) AND NEW.status<>'requested' THEN RAISE EXCEPTION 'Somente administradores e corretores vinculados podem confirmar a vistoria'; END IF;
 NEW.updated_at:=now(); RETURN NEW;
END; $$;