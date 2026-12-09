CREATE OR REPLACE FUNCTION public.push_public_key()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
  SELECT value FROM public.internal_keys WHERE name = 'push_public'
$$;

CREATE OR REPLACE FUNCTION public.register_push_subscription(_endpoint text, _p256dh text, _auth text, _device text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _endpoint IS NULL OR length(_endpoint) > 1000
     OR _endpoint !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com)/'
     OR _p256dh IS NULL OR _p256dh !~ '^[A-Za-z0-9_+/=-]{16,300}$'
     OR _auth IS NULL OR _auth !~ '^[A-Za-z0-9_+/=-]{16,300}$' THEN
    RETURN false;
  END IF;
  INSERT INTO public.push_subscriptions (endpoint, p256dh, auth, user_id, device_info)
  VALUES (_endpoint, _p256dh, _auth, auth.uid(), left(_device, 300))
  ON CONFLICT (endpoint) DO UPDATE
    SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
        user_id = COALESCE(EXCLUDED.user_id, public.push_subscriptions.user_id),
        device_info = EXCLUDED.device_info;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.admin_push_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  RETURN jsonb_build_object(
    'subscribers', (SELECT count(*) FROM public.push_subscriptions),
    'sent', (SELECT count(*) FROM public.notifications WHERE status = 'sent'));
END $$;

CREATE OR REPLACE FUNCTION public.admin_push_material()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  RETURN jsonb_build_object(
    'public_key', (SELECT value FROM public.internal_keys WHERE name = 'push_public'),
    'private_key', (SELECT value FROM public.internal_keys WHERE name = 'push_private'),
    'subscriptions', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', s.id, 'endpoint', s.endpoint, 'p256dh', s.p256dh, 'auth', s.auth))
                               FROM (SELECT * FROM public.push_subscriptions ORDER BY created_at LIMIT 5000) s), '[]'::jsonb));
END $$;

CREATE OR REPLACE FUNCTION public.admin_push_remove(_ids uuid[])
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  DELETE FROM public.push_subscriptions WHERE id = ANY(_ids);
END $$;

REVOKE ALL ON FUNCTION public.push_public_key() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.register_push_subscription(text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_push_stats() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_push_material() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_push_remove(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.push_public_key() TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.register_push_subscription(text, text, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_push_stats() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_push_material() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_push_remove(uuid[]) TO authenticated, service_role;