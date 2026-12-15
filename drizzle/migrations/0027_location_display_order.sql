ALTER TABLE public.custom_boxes ADD COLUMN sort_order integer NOT NULL DEFAULT 0;
CREATE INDEX custom_boxes_location_order_idx ON public.custom_boxes(vessel_id, locker_id, sort_order);
CREATE OR REPLACE FUNCTION public.guard_box_display_order() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.sort_order IS DISTINCT FROM OLD.sort_order AND (NOT public.crew_access_enabled() OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=NEW.vessel_id AND role='owner')) THEN RAISE EXCEPTION 'Only vessel Admins can reorder locations'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_box_display_order BEFORE UPDATE OF sort_order ON public.custom_boxes FOR EACH ROW EXECUTE FUNCTION public.guard_box_display_order();
CREATE OR REPLACE FUNCTION public.reorder_inventory_location(p_type text,p_id text,p_position integer) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v uuid := public.current_vessel(); parent uuid; ids text[]; target text; n integer;
BEGIN
 IF auth.uid() IS NULL OR v IS NULL OR NOT public.crew_access_enabled() OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=v AND role='owner') THEN RAISE EXCEPTION 'Only vessel Admins can reorder locations'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(v::text,0));
 IF p_type='store' THEN
  SELECT id::text INTO target FROM public.inventory_stores WHERE id::text=p_id AND vessel_id=v;
  SELECT array_agg(id::text ORDER BY sort_order,name,id) INTO ids FROM public.inventory_stores WHERE vessel_id=v;
 ELSIF p_type='locker' THEN
  SELECT id::text,store_id INTO target,parent FROM public.inventory_lockers WHERE id::text=p_id AND vessel_id=v;
  SELECT array_agg(id::text ORDER BY sort_order,name,id) INTO ids FROM public.inventory_lockers WHERE vessel_id=v AND store_id=parent;
 ELSIF p_type='box' THEN
  SELECT name,locker_id INTO target,parent FROM public.custom_boxes WHERE name=p_id AND vessel_id=v;
  SELECT array_agg(name ORDER BY sort_order,name,id) INTO ids FROM public.custom_boxes WHERE vessel_id=v AND locker_id IS NOT DISTINCT FROM parent;
 ELSE RAISE EXCEPTION 'Invalid location type'; END IF;
 n:=coalesce(array_length(ids,1),0);
 IF target IS NULL OR p_position IS NULL OR p_position<1 OR p_position>n THEN RAISE EXCEPTION 'Invalid location or position'; END IF;
 ids:=array_remove(ids,target);
 ids:=coalesce(ids[1:p_position-1],ARRAY[]::text[]) || ARRAY[target] || coalesce(ids[p_position:n],ARRAY[]::text[]);
 IF p_type='store' THEN UPDATE public.inventory_stores SET sort_order=array_position(ids,id::text) WHERE vessel_id=v;
 ELSIF p_type='locker' THEN UPDATE public.inventory_lockers SET sort_order=array_position(ids,id::text) WHERE vessel_id=v AND store_id=parent;
 ELSE UPDATE public.custom_boxes SET sort_order=array_position(ids,name) WHERE vessel_id=v AND locker_id IS NOT DISTINCT FROM parent; END IF;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.reorder_inventory_location(text,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reorder_inventory_location(text,text,integer) TO authenticated;
REVOKE ALL ON FUNCTION public.guard_box_display_order() FROM PUBLIC,anon;