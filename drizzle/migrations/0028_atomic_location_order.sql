CREATE OR REPLACE FUNCTION public.save_inventory_location_order(p_type text,p_id text,p_order text[]) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v uuid := public.current_vessel(); parent uuid; ids text[]; target text;
BEGIN
 IF auth.uid() IS NULL OR v IS NULL OR NOT public.crew_access_enabled() OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=v AND role='owner') THEN RAISE EXCEPTION 'Only vessel Admins can reorder locations'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v::text,0));
 IF p_type='store' THEN
  SELECT id::text INTO target FROM public.inventory_stores WHERE id::text=p_id AND vessel_id=v;
  SELECT array_agg(id::text) INTO ids FROM public.inventory_stores WHERE vessel_id=v;
 ELSIF p_type='locker' THEN
  SELECT id::text,store_id INTO target,parent FROM public.inventory_lockers WHERE id::text=p_id AND vessel_id=v;
  SELECT array_agg(id::text) INTO ids FROM public.inventory_lockers WHERE vessel_id=v AND store_id=parent;
 ELSIF p_type='box' THEN
  SELECT name,locker_id INTO target,parent FROM public.custom_boxes WHERE name=p_id AND vessel_id=v;
  SELECT array_agg(name) INTO ids FROM public.custom_boxes WHERE vessel_id=v AND locker_id IS NOT DISTINCT FROM parent;
 ELSE RAISE EXCEPTION 'Invalid location type'; END IF;
 IF target IS NULL OR p_order IS NULL OR cardinality(p_order)<>cardinality(ids) OR NOT (p_order @> ids AND ids @> p_order) OR cardinality(p_order)<>(SELECT count(DISTINCT x) FROM unnest(p_order) x) THEN RAISE EXCEPTION 'Locations changed; refresh and try again'; END IF;
 IF p_type='store' THEN UPDATE public.inventory_stores SET sort_order=array_position(p_order,id::text) WHERE vessel_id=v;
 ELSIF p_type='locker' THEN UPDATE public.inventory_lockers SET sort_order=array_position(p_order,id::text) WHERE vessel_id=v AND store_id=parent;
 ELSE UPDATE public.custom_boxes SET sort_order=array_position(p_order,name) WHERE vessel_id=v AND locker_id IS NOT DISTINCT FROM parent; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.save_inventory_location_order(text,text,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.save_inventory_location_order(text,text,text[]) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.reorder_inventory_location(text,text,integer) FROM authenticated;
COMMENT ON FUNCTION public.reorder_inventory_location(text,text,integer) IS 'DEPRECATED: replaced by save_inventory_location_order';