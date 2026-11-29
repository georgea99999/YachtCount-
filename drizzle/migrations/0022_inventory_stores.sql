CREATE TABLE public.inventory_stores (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), vessel_id uuid NOT NULL DEFAULT public.current_vessel() REFERENCES public.vessels(id), name text NOT NULL, sort_order integer NOT NULL DEFAULT 0, UNIQUE(vessel_id,name));
GRANT SELECT,INSERT,UPDATE,DELETE ON public.inventory_stores TO authenticated;
GRANT ALL ON public.inventory_stores TO service_role;
ALTER TABLE public.inventory_stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY store_read ON public.inventory_stores FOR SELECT TO authenticated USING (vessel_id=public.current_vessel() AND public.crew_access_enabled());
CREATE POLICY store_admin ON public.inventory_stores FOR ALL TO authenticated USING (vessel_id=public.current_vessel() AND public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=inventory_stores.vessel_id AND role='owner')) WITH CHECK (vessel_id=public.current_vessel() AND public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=inventory_stores.vessel_id AND role='owner'));
ALTER TABLE public.custom_boxes ADD COLUMN store_id uuid REFERENCES public.inventory_stores(id);
INSERT INTO public.custom_boxes(name,vessel_id,user_id) SELECT DISTINCT ON (s.vessel_id,s.box) s.box,s.vessel_id,s.user_id FROM public.stock_items s WHERE s.vessel_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.custom_boxes b WHERE b.vessel_id=s.vessel_id AND b.name=s.box);
CREATE INDEX stock_vessel_box ON public.stock_items(vessel_id,box,id);
CREATE INDEX boxes_store ON public.custom_boxes(vessel_id,store_id);
CREATE OR REPLACE FUNCTION public.validate_box_store() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NEW.store_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.inventory_stores WHERE id=NEW.store_id AND vessel_id=NEW.vessel_id) THEN RAISE EXCEPTION 'Store unavailable'; END IF;
IF TG_OP='UPDATE' AND NEW.store_id IS DISTINCT FROM OLD.store_id AND auth.uid() IS NOT NULL AND NOT (public.crew_access_enabled() AND EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=NEW.vessel_id AND role='owner')) THEN RAISE EXCEPTION 'Only an Admin can move boxes between stores'; END IF;
RETURN NEW; END $$;
CREATE TRIGGER validate_box_store BEFORE INSERT OR UPDATE ON public.custom_boxes FOR EACH ROW EXECUTE FUNCTION public.validate_box_store();
CREATE OR REPLACE FUNCTION public.ensure_stock_box() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NEW.vessel_id IS NOT NULL THEN INSERT INTO public.custom_boxes(name,vessel_id,user_id) VALUES(NEW.box,NEW.vessel_id,NEW.user_id) ON CONFLICT(vessel_id,name) WHERE vessel_id IS NOT NULL DO NOTHING; END IF; RETURN NEW; END $$;
CREATE TRIGGER zz_ensure_stock_box BEFORE INSERT OR UPDATE ON public.stock_items FOR EACH ROW EXECUTE FUNCTION public.ensure_stock_box();
CREATE OR REPLACE FUNCTION public.rename_inventory_box(old_name text,new_name text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE vid uuid:=public.current_vessel(); BEGIN
IF vid IS NULL OR NOT public.crew_access_enabled() OR NOT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=auth.uid() AND vessel_id=vid AND role='owner') THEN RAISE EXCEPTION 'Only an Admin can rename boxes'; END IF;
IF trim(new_name)='' THEN RAISE EXCEPTION 'Enter a box name'; END IF;
LOCK TABLE public.stock_items IN SHARE ROW EXCLUSIVE MODE;
UPDATE public.custom_boxes SET name=trim(new_name) WHERE vessel_id=vid AND name=old_name;
UPDATE public.stock_items SET box=trim(new_name) WHERE vessel_id=vid AND box=old_name;
UPDATE public.usage_history SET box=trim(new_name) WHERE vessel_id=vid AND box=old_name;
UPDATE public.stock_takes SET completed_boxes=array_replace(completed_boxes,old_name,trim(new_name)) WHERE vessel_id=vid AND old_name=ANY(completed_boxes);
END $$;
REVOKE ALL ON FUNCTION public.rename_inventory_box(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.rename_inventory_box(text,text) TO authenticated,service_role;