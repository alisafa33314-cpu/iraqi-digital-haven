CREATE OR REPLACE FUNCTION public.register_push_subscription(_endpoint text, _p256dh text, _auth text, _device text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF _endpoint IS NULL OR length(_endpoint) > 1000
     OR _endpoint !~ '^https://(fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com)/'
     OR _p256dh IS NULL OR length(_p256dh) NOT BETWEEN 16 AND 300 OR _p256dh !~ '^[A-Za-z0-9_+/=-]+$'
     OR _auth IS NULL OR length(_auth) NOT BETWEEN 16 AND 300 OR _auth !~ '^[A-Za-z0-9_+/=-]+$' THEN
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