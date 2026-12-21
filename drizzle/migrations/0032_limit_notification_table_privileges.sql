REVOKE ALL ON public.vessel_notifications FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.vessel_notifications FROM authenticated;
GRANT SELECT ON public.vessel_notifications TO authenticated;
REVOKE ALL ON public.notification_clears FROM anon;
REVOKE DELETE, TRUNCATE, REFERENCES, TRIGGER ON public.notification_clears FROM authenticated;
GRANT SELECT, INSERT, UPDATE ON public.notification_clears TO authenticated;