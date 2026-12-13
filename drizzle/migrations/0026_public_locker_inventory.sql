CREATE OR REPLACE FUNCTION public.public_locker_inventory(p_store_id uuid, p_locker_id uuid)
RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = public
AS $$
 SELECT jsonb_build_object(
  'vessel_name', v.name, 'store_name', s.name, 'locker_name', l.name,
  'boxes', COALESCE((SELECT jsonb_agg(jsonb_build_object(
   'id', b.id, 'name', b.name,
   'items', COALESCE((SELECT jsonb_agg(jsonb_build_object(
    'id', i.id, 'name', i.name, 'brand', i.brand, 'size', i.size,
    'quantity', i.quantity, 'min_quantity', i.min_quantity
   ) ORDER BY lower(i.name), i.id)
   FROM public.stock_items i WHERE i.vessel_id = v.id AND i.box = b.name), '[]'::jsonb)
  ) ORDER BY lower(b.name), b.id)
  FROM public.custom_boxes b
  WHERE b.locker_id = l.id AND b.store_id = s.id AND b.vessel_id = v.id), '[]'::jsonb)
 )
 FROM public.inventory_lockers l
 JOIN public.inventory_stores s ON s.id = l.store_id AND s.vessel_id = l.vessel_id
 JOIN public.vessels v ON v.id = l.vessel_id AND v.active
 WHERE l.id = p_locker_id AND s.id = p_store_id;
$$;
REVOKE ALL ON FUNCTION public.public_locker_inventory(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.public_locker_inventory(uuid, uuid) TO anon, authenticated, service_role;
COMMENT ON FUNCTION public.public_locker_inventory(uuid, uuid) IS 'Read-only QR locker projection. Requires exact matching store/locker UUIDs and an active vessel; no direct table grants or editing access.';