CREATE OR REPLACE FUNCTION public.can_access_rental_contract(_user_id uuid, _contract_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
SELECT _user_id = (select auth.uid()) AND (
 public.is_staff(_user_id)
 OR EXISTS (
  SELECT 1 FROM public.rental_contracts rc
  LEFT JOIN public.properties p ON p.id=rc.property_id
  JOIN public.portal_access_links pal ON
   ((pal.client_id=rc.landlord_client_id OR pal.client_id=p.client_id) AND pal.role='owner')
   OR (pal.client_id=rc.tenant_client_id AND pal.role='tenant')
   OR (pal.client_id=rc.guarantor_client_id AND pal.role IN ('tenant','owner'))
  WHERE rc.id=_contract_id AND pal.user_id=_user_id AND pal.revoked_at IS NULL
 )
);
$$;
REVOKE ALL ON FUNCTION public.can_access_rental_contract(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.can_access_rental_contract(uuid,uuid) TO authenticated,service_role;
NOTIFY pgrst,'reload schema';