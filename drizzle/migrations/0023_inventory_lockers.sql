CREATE TABLE public.inventory_lockers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 vessel_id uuid NOT NULL DEFAULT public.current_vessel() REFERENCES public.vessels(id),
 store_id uuid NOT NULL REFERENCES public.inventory_stores(id),
 name text NOT NULL,
 sort_order integer NOT NULL DEFAULT 0,
 UNIQUE(store_id,name)
);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.inventory_lockers TO authenticated;
GRANT ALL ON public.inventory_lockers TO service_role;
ALTER TABLE public.inventory_lockers ENABLE ROW LEVEL SECURITY;
CREATE POLICY locker_read ON public.inventory_lockers FOR SELECT TO authenticated USING(vessel_id=public.current_vessel() AND public.crew_access_enabled());
CREATE POLICY locker_admin ON public.inventory_lockers FOR ALL TO authenticated USING(vessel_id=public.current_vessel() AND public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=inventory_lockers.vessel_id AND role='owner')) WITH CHECK(vessel_id=public.current_vessel() AND public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=inventory_lockers.vessel_id AND role='owner'));
ALTER TABLE public.custom_boxes ADD COLUMN locker_id uuid REFERENCES public.inventory_lockers(id);
CREATE INDEX boxes_locker ON public.custom_boxes(vessel_id,locker_id);
CREATE OR REPLACE FUNCTION public.validate_inventory_locker() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF trim(NEW.name)='' THEN RAISE EXCEPTION 'Enter a locker name'; END IF;
 NEW.name:=trim(NEW.name);
 IF NOT EXISTS(SELECT 1 FROM public.inventory_stores WHERE id=NEW.store_id AND vessel_id=NEW.vessel_id) THEN RAISE EXCEPTION 'Store unavailable'; END IF;
 IF TG_OP='UPDATE' AND (NEW.store_id IS DISTINCT FROM OLD.store_id OR NEW.vessel_id IS DISTINCT FROM OLD.vessel_id) THEN RAISE EXCEPTION 'Create the locker in its destination store and move its boxes first'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_inventory_locker BEFORE INSERT OR UPDATE ON public.inventory_lockers FOR EACH ROW EXECUTE FUNCTION public.validate_inventory_locker();
CREATE OR REPLACE FUNCTION public.validate_box_store() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.store_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.inventory_stores WHERE id=NEW.store_id AND vessel_id=NEW.vessel_id) THEN RAISE EXCEPTION 'Store unavailable'; END IF;
 IF TG_OP='INSERT' OR NEW.locker_id IS DISTINCT FROM OLD.locker_id OR NEW.store_id IS DISTINCT FROM OLD.store_id THEN
  IF NEW.locker_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.inventory_lockers WHERE id=NEW.locker_id AND store_id=NEW.store_id AND vessel_id=NEW.vessel_id) THEN RAISE EXCEPTION 'Choose a locker in this store'; END IF;
 END IF;
 IF TG_OP='UPDATE' AND (NEW.store_id IS DISTINCT FROM OLD.store_id OR NEW.locker_id IS DISTINCT FROM OLD.locker_id) AND auth.uid() IS NOT NULL AND NOT(public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=NEW.vessel_id AND role='owner')) THEN RAISE EXCEPTION 'Only an Admin can move boxes'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.ensure_stock_box() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.vessel_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.custom_boxes WHERE vessel_id=NEW.vessel_id AND name=NEW.box) THEN RAISE EXCEPTION 'Create this box in a locker before adding items'; END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.delete_inventory_location(location_type text, location_id uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE vid uuid:=public.current_vessel(); removed integer;
BEGIN
 IF vid IS NULL OR NOT public.crew_access_enabled() OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=vid AND role='owner') THEN RAISE EXCEPTION 'Only vessel Admins can delete locations'; END IF;
 LOCK TABLE public.inventory_stores,public.inventory_lockers,public.custom_boxes,public.stock_items IN SHARE ROW EXCLUSIVE MODE;
 IF location_type='locker' THEN
  IF EXISTS(SELECT 1 FROM public.custom_boxes WHERE vessel_id=vid AND locker_id=location_id) THEN RAISE EXCEPTION 'Move or delete all boxes before deleting this locker'; END IF;
  DELETE FROM public.inventory_lockers WHERE id=location_id AND vessel_id=vid;
 ELSIF location_type='store' THEN
  IF (SELECT count(*) FROM public.inventory_stores WHERE vessel_id=vid)<=1 THEN RAISE EXCEPTION 'Keep at least one store'; END IF;
  IF EXISTS(SELECT 1 FROM public.inventory_lockers WHERE vessel_id=vid AND store_id=location_id) OR EXISTS(SELECT 1 FROM public.custom_boxes WHERE vessel_id=vid AND store_id=location_id) THEN RAISE EXCEPTION 'Move or delete all lockers and boxes before deleting this store'; END IF;
  DELETE FROM public.inventory_stores WHERE id=location_id AND vessel_id=vid;
 ELSE RAISE EXCEPTION 'Unknown location type'; END IF;
 GET DIAGNOSTICS removed=ROW_COUNT; RETURN removed>0;
END $$;
REVOKE EXECUTE ON FUNCTION public.delete_inventory_location(text,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.delete_inventory_location(text,uuid) TO authenticated,service_role;
CREATE OR REPLACE FUNCTION public.guard_location_delete() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 LOCK TABLE public.inventory_stores,public.inventory_lockers,public.custom_boxes,public.stock_items IN SHARE ROW EXCLUSIVE MODE;
 IF TG_TABLE_NAME='inventory_stores' THEN
  IF auth.uid() IS NOT NULL AND (SELECT count(*) FROM public.inventory_stores WHERE vessel_id=OLD.vessel_id)<=1 THEN RAISE EXCEPTION 'Keep at least one store'; END IF;
  IF EXISTS(SELECT 1 FROM public.inventory_lockers WHERE store_id=OLD.id) OR EXISTS(SELECT 1 FROM public.custom_boxes WHERE store_id=OLD.id) THEN RAISE EXCEPTION 'Store must be empty'; END IF;
 ELSIF TG_TABLE_NAME='inventory_lockers' THEN
  IF EXISTS(SELECT 1 FROM public.custom_boxes WHERE locker_id=OLD.id) THEN RAISE EXCEPTION 'Locker must be empty'; END IF;
 ELSE
  IF EXISTS(SELECT 1 FROM public.stock_items WHERE vessel_id=OLD.vessel_id AND box=OLD.name) THEN RAISE EXCEPTION 'Box must be empty'; END IF;
 END IF;
 RETURN OLD;
END $$;
CREATE TRIGGER guard_store_delete BEFORE DELETE ON public.inventory_stores FOR EACH ROW EXECUTE FUNCTION public.guard_location_delete();
CREATE TRIGGER guard_locker_delete BEFORE DELETE ON public.inventory_lockers FOR EACH ROW EXECUTE FUNCTION public.guard_location_delete();
CREATE TRIGGER guard_box_delete BEFORE DELETE ON public.custom_boxes FOR EACH ROW EXECUTE FUNCTION public.guard_location_delete();