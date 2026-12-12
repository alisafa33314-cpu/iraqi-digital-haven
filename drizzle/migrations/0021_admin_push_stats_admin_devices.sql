CREATE OR REPLACE FUNCTION public.admin_push_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  RETURN jsonb_build_object(
    'subscribers', (SELECT count(*) FROM public.push_subscriptions),
    'admin_devices', (SELECT count(*) FROM public.push_subscriptions s WHERE s.is_admin
       AND EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = s.user_id AND r.role = 'admin')),
    'sent', (SELECT count(*) FROM public.notifications WHERE status = 'sent'));
END $$;