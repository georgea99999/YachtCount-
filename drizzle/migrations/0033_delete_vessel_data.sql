CREATE OR REPLACE FUNCTION public.delete_vessel_data(vid uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.vessels WHERE id = vid) THEN RAISE EXCEPTION 'Vessel not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.vessels WHERE id = vid AND active) THEN RAISE EXCEPTION 'Deactivate the vessel before deleting it'; END IF;
  DELETE FROM public.notification_clears WHERE user_id IN (SELECT user_id FROM public.vessel_members WHERE vessel_id = vid);
  DELETE FROM public.profiles WHERE id IN (SELECT user_id FROM public.vessel_members WHERE vessel_id = vid)
    AND id NOT IN (SELECT user_id FROM public.platform_admins);
  -- Children first: the location guards require boxes, lockers and stores to be empty in this order.
  DELETE FROM public.stock_items WHERE vessel_id = vid;
  DELETE FROM public.custom_boxes WHERE vessel_id = vid;
  DELETE FROM public.inventory_lockers WHERE vessel_id = vid;
  DELETE FROM public.inventory_stores WHERE vessel_id = vid;
  DELETE FROM public.usage_history WHERE vessel_id = vid;
  DELETE FROM public.stock_takes WHERE vessel_id = vid;
  DELETE FROM public.tasks WHERE vessel_id = vid;
  DELETE FROM public.deck_orders WHERE vessel_id = vid;
  DELETE FROM public.attachments WHERE vessel_id = vid;
  DELETE FROM public.damage_reports WHERE vessel_id = vid;
  DELETE FROM public.vessel_notifications WHERE vessel_id = vid;
  DELETE FROM public.user_roles WHERE vessel_id = vid;
  DELETE FROM public.vessel_members WHERE vessel_id = vid;
  DELETE FROM public.vessel_credentials WHERE vessel_id = vid;
  DELETE FROM public.vessels WHERE id = vid;
  RETURN true;
END $$;
REVOKE EXECUTE ON FUNCTION public.delete_vessel_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_vessel_data(uuid) TO service_role;