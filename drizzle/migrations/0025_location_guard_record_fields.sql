CREATE OR REPLACE FUNCTION public.guard_location_edit() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF trim(NEW.name)='' THEN RAISE EXCEPTION 'Enter a location name'; END IF;
 NEW.name:=trim(NEW.name);
 IF TG_TABLE_NAME='custom_boxes' THEN
  IF TG_OP='UPDATE' THEN
   IF (NEW.name IS DISTINCT FROM OLD.name OR NEW.vessel_id IS DISTINCT FROM OLD.vessel_id OR NEW.store_id IS DISTINCT FROM OLD.store_id OR NEW.locker_id IS DISTINCT FROM OLD.locker_id) AND auth.uid() IS NOT NULL AND NOT(public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=NEW.vessel_id AND role='owner')) THEN RAISE EXCEPTION 'Only vessel Admins can edit box locations'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END $$;