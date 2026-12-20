ALTER TABLE public.vessel_notifications ADD COLUMN resolved_at timestamptz;
REVOKE INSERT, DELETE ON public.vessel_notifications FROM authenticated;
DROP POLICY vessel_notifications_add ON public.vessel_notifications;
DROP POLICY vessel_notifications_admin_remove ON public.vessel_notifications;
CREATE INDEX vessel_notifications_deleted_item_idx ON public.vessel_notifications ((deleted_item->>'itemId')) WHERE type = 'deleted' AND resolved_at IS NULL;

CREATE FUNCTION public.record_stock_notification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  product public.stock_items;
  notice_type text;
  notice_message text;
  deleted_data jsonb;
  restored boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RETURN NULL; END IF;
  IF TG_OP = 'DELETE' THEN product := OLD; ELSE product := NEW; END IF;
  IF product.vessel_id IS NULL OR product.vessel_id IS DISTINCT FROM public.current_vessel() OR NOT public.crew_access_enabled() THEN RETURN NULL; END IF;
  IF TG_OP = 'DELETE' THEN
    notice_type := 'deleted';
    notice_message := format('Removed "%s" from %s', product.name, product.box);
    deleted_data := jsonb_build_object('itemId', product.id, 'name', product.name, 'brand', product.brand, 'size', product.size, 'quantity', product.quantity, 'box', product.box, 'minQuantity', product.min_quantity, 'originalIndex', product.sort_order);
  ELSIF TG_OP = 'INSERT' THEN
    WITH resolved AS (
      UPDATE public.vessel_notifications SET resolved_at = now()
      WHERE vessel_id = product.vessel_id AND type = 'deleted' AND resolved_at IS NULL AND deleted_item->>'itemId' = product.id::text
      RETURNING id
    ) SELECT EXISTS(SELECT 1 FROM resolved) INTO restored;
    notice_type := 'added';
    IF restored THEN notice_message := format('Restored "%s" to %s', product.name, product.box);
    ELSE notice_message := format('Added "%s" (%s) to %s', product.name, product.quantity, product.box); END IF;
  ELSE
    IF (NEW.name,NEW.box,NEW.quantity,NEW.min_quantity,NEW.brand,NEW.size) IS NOT DISTINCT FROM (OLD.name,OLD.box,OLD.quantity,OLD.min_quantity,OLD.brand,OLD.size) THEN RETURN NULL; END IF;
    notice_type := 'updated';
    IF NEW.box IS DISTINCT FROM OLD.box THEN
      -- A box rename is already recorded once by its own trigger.
      IF NOT EXISTS(SELECT 1 FROM public.custom_boxes WHERE vessel_id = product.vessel_id AND name = OLD.box) THEN RETURN NULL; END IF;
      notice_message := format('Moved "%s" from %s to %s', NEW.name, OLD.box, NEW.box);
    ELSIF NEW.quantity IS DISTINCT FROM OLD.quantity THEN
      notice_message := format('Changed "%s" quantity from %s to %s in %s', NEW.name, OLD.quantity, NEW.quantity, NEW.box);
    ELSE notice_message := format('Updated "%s" in %s', NEW.name, NEW.box); END IF;
  END IF;
  INSERT INTO public.vessel_notifications(vessel_id,type,item_name,message,deleted_item)
  VALUES(product.vessel_id,notice_type,left(product.name,300),left(notice_message,600),deleted_data);
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_stock_notification() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER record_stock_notification AFTER INSERT OR UPDATE OR DELETE ON public.stock_items FOR EACH ROW EXECUTE FUNCTION public.record_stock_notification();

CREATE FUNCTION public.record_box_notification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NEW.vessel_id = public.current_vessel() AND public.crew_access_enabled() AND NEW.name IS DISTINCT FROM OLD.name THEN
    INSERT INTO public.vessel_notifications(vessel_id,type,item_name,message)
    VALUES(NEW.vessel_id,'updated',left(OLD.name,300),left(format('Renamed "%s" to "%s"',OLD.name,NEW.name),600));
  END IF;
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_box_notification() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER record_box_notification AFTER UPDATE ON public.custom_boxes FOR EACH ROW EXECUTE FUNCTION public.record_box_notification();