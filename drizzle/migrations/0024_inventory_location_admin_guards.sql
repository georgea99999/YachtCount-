CREATE POLICY admin_box_insert ON public.custom_boxes AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK(public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=custom_boxes.vessel_id AND role='owner'));
CREATE POLICY admin_box_delete ON public.custom_boxes AS RESTRICTIVE FOR DELETE TO authenticated USING(public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=custom_boxes.vessel_id AND role='owner'));
CREATE OR REPLACE FUNCTION public.guard_location_edit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF trim(NEW.name)='' THEN RAISE EXCEPTION 'Enter a location name'; END IF;
 NEW.name:=trim(NEW.name);
 IF TG_TABLE_NAME='custom_boxes' AND TG_OP='UPDATE' AND (NEW.name IS DISTINCT FROM OLD.name OR NEW.vessel_id IS DISTINCT FROM OLD.vessel_id OR NEW.store_id IS DISTINCT FROM OLD.store_id OR NEW.locker_id IS DISTINCT FROM OLD.locker_id) AND auth.uid() IS NOT NULL AND NOT(public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=NEW.vessel_id AND role='owner')) THEN RAISE EXCEPTION 'Only vessel Admins can edit box locations'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER guard_store_edit BEFORE INSERT OR UPDATE ON public.inventory_stores FOR EACH ROW EXECUTE FUNCTION public.guard_location_edit();
CREATE TRIGGER guard_box_edit BEFORE INSERT OR UPDATE ON public.custom_boxes FOR EACH ROW EXECUTE FUNCTION public.guard_location_edit();