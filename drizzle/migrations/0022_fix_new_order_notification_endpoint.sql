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
        url := 'https://iraqi-digital-haven.lovable.app/api/public/new-order-push',
        headers := hdrs,
        body := jsonb_build_object('orderId', NEW.id));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_order push failed order=% error=%', NEW.id, SQLERRM;
  END;

  BEGIN
    IF public.notify_enabled('notify_admin_telegram') THEN
      PERFORM net.http_post(
        url := 'https://iraqi-digital-haven.lovable.app/api/public/new-order-telegram',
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
        url := 'https://iraqi-digital-haven.lovable.app/api/public/new-order-email',
        headers := hdrs,
        body := jsonb_build_object('orderId', NEW.id));
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_new_order email failed order=% error=%', NEW.id, SQLERRM;
  END;

  RETURN NULL;
END;
$function$;