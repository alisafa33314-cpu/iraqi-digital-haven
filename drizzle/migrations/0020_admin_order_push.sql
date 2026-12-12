ALTER TABLE public.push_subscriptions ADD COLUMN is_admin boolean NOT NULL DEFAULT false;
CREATE INDEX push_subscriptions_admin_idx ON public.push_subscriptions (user_id) WHERE is_admin;

CREATE OR REPLACE FUNCTION public.admin_register_order_push(_endpoint text, _p256dh text, _auth text, _device text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  IF NOT public.register_push_subscription(_endpoint, _p256dh, _auth, _device) THEN RETURN false; END IF;
  UPDATE public.push_subscriptions SET is_admin = true, user_id = auth.uid() WHERE endpoint = _endpoint;
  RETURN true;
END $$;

CREATE OR REPLACE FUNCTION public.admin_unregister_order_push(_endpoint text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  UPDATE public.push_subscriptions SET is_admin = false WHERE endpoint = _endpoint;
END $$;

CREATE OR REPLACE FUNCTION public.admin_order_push_enabled(_endpoint text)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  RETURN EXISTS (SELECT 1 FROM public.push_subscriptions WHERE endpoint = _endpoint AND is_admin AND user_id = auth.uid());
END $$;

REVOKE ALL ON FUNCTION public.admin_register_order_push(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_unregister_order_push(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_order_push_enabled(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_register_order_push(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_unregister_order_push(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_order_push_enabled(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_push_stats()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public' AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN RAISE EXCEPTION 'unauthorized'; END IF;
  RETURN jsonb_build_object(
    'subscribers', (SELECT count(*) FROM public.push_subscriptions),
    'admin_devices', (SELECT count(*) FROM public.push_subscriptions s WHERE s.is_admin AND public.has_role(s.user_id, 'admin')),
    'sent', (SELECT count(*) FROM public.notifications WHERE status = 'sent'));
END $$;

CREATE OR REPLACE FUNCTION public.notify_new_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  k text;
  hdrs jsonb;
BEGIN
  SELECT value INTO k FROM public.internal_keys WHERE name = 'order_notify';
  hdrs := jsonb_build_object('Content-Type', 'application/json', 'X-Notify-Key', coalesce(k, ''));

  BEGIN
    IF EXISTS (SELECT 1 FROM public.push_subscriptions WHERE is_admin) THEN
      PERFORM net.http_post(
        url := 'https://project--fd87e337-5eb6-4095-bf49-0a3f52f40e19.lovable.app/api/public/new-order-push',
        headers := hdrs,
        body := jsonb_build_object('orderId', NEW.id));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_order push failed order=% error=%', NEW.id, SQLERRM;
  END;

  BEGIN
    IF public.notify_enabled('notify_admin_telegram') THEN
      PERFORM net.http_post(
        url := 'https://project--fd87e337-5eb6-4095-bf49-0a3f52f40e19.lovable.app/api/public/new-order-telegram',
        headers := hdrs,
        body := jsonb_build_object('orderId', NEW.id));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_order telegram failed order=% error=%', NEW.id, SQLERRM;
  END;

  BEGIN
    IF public.notify_enabled('notify_admin_whatsapp') THEN
      PERFORM public.whatsapp_notify_order(NEW.id);
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_order whatsapp failed order=% error=%', NEW.id, SQLERRM;
  END;

  BEGIN
    IF public.notify_enabled('notify_admin_email') OR coalesce(NEW.customer_email,'') <> '' THEN
      PERFORM net.http_post(
        url := 'https://project--fd87e337-5eb6-4095-bf49-0a3f52f40e19.lovable.app/api/public/new-order-email',
        headers := hdrs,
        body := jsonb_build_object('orderId', NEW.id));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_order email failed order=% error=%', NEW.id, SQLERRM;
  END;

  RETURN NULL;
END;
$function$;