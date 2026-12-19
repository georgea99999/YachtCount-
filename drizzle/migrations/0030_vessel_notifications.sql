CREATE TABLE public.vessel_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vessel_id uuid NOT NULL REFERENCES public.vessels(id) ON DELETE CASCADE,
  actor_username text,
  type text NOT NULL CHECK (type IN ('added','updated','deleted')),
  item_name text NOT NULL CHECK (char_length(item_name) <= 300),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 600),
  deleted_item jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX vessel_notifications_vessel_created_idx ON public.vessel_notifications (vessel_id, created_at DESC);

GRANT SELECT, INSERT, DELETE ON public.vessel_notifications TO authenticated;
GRANT ALL ON public.vessel_notifications TO service_role;
ALTER TABLE public.vessel_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY vessel_notifications_read ON public.vessel_notifications FOR SELECT TO authenticated
  USING (vessel_id = (SELECT public.current_vessel()) AND (SELECT public.crew_access_enabled()));
CREATE POLICY vessel_notifications_add ON public.vessel_notifications FOR INSERT TO authenticated
  WITH CHECK (vessel_id = (SELECT public.current_vessel()) AND (SELECT public.crew_access_enabled()));
CREATE POLICY vessel_notifications_admin_remove ON public.vessel_notifications FOR DELETE TO authenticated
  USING (
    vessel_id = (SELECT public.current_vessel())
    AND (SELECT public.crew_access_enabled())
    AND vessel_id IN (
      SELECT r.vessel_id FROM public.user_roles r
      WHERE r.user_id = (SELECT auth.uid()) AND r.role IN ('owner','junior')
    )
  );

-- The server, not the device, decides which vessel and crew member a notice belongs to.
CREATE FUNCTION public.stamp_vessel_notification() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  NEW.vessel_id := public.current_vessel();
  IF NEW.vessel_id IS NULL THEN
    RAISE EXCEPTION 'No active vessel for this account';
  END IF;
  NEW.actor_username := (SELECT username FROM public.profiles WHERE id = auth.uid());
  NEW.created_at := now();
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.stamp_vessel_notification() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER stamp_vessel_notification BEFORE INSERT ON public.vessel_notifications
  FOR EACH ROW EXECUTE FUNCTION public.stamp_vessel_notification();

CREATE TABLE public.notification_clears (
  user_id uuid PRIMARY KEY,
  cleared_at timestamptz NOT NULL
);
GRANT SELECT, INSERT, UPDATE ON public.notification_clears TO authenticated;
GRANT ALL ON public.notification_clears TO service_role;
ALTER TABLE public.notification_clears ENABLE ROW LEVEL SECURITY;
CREATE POLICY notification_clears_read ON public.notification_clears FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));
CREATE POLICY notification_clears_add ON public.notification_clears FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY notification_clears_change ON public.notification_clears FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));

ALTER PUBLICATION supabase_realtime ADD TABLE public.vessel_notifications;