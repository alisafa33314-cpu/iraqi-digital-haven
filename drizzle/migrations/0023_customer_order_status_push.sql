CREATE TABLE public.push_order_links (
  subscription_id uuid NOT NULL REFERENCES public.push_subscriptions(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (subscription_id, order_id)
);
CREATE INDEX push_order_links_order_idx ON public.push_order_links (order_id);
GRANT ALL ON public.push_order_links TO service_role;
ALTER TABLE public.push_order_links ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.push_order_links IS 'Which customer devices get status alerts for which order. Reached only through link_push_orders and order_push_devices.';

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx ON public.push_subscriptions (user_id) WHERE user_id IS NOT NULL;

-- A device may follow an order only when the caller owns it (same rule as reading the order).
CREATE OR REPLACE FUNCTION public.link_push_orders(_endpoint text, _ids uuid[], _tokens text[] DEFAULT '{}'::text[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  sub uuid;
  n integer;
BEGIN
  IF _endpoint IS NULL OR _ids IS NULL THEN RETURN 0; END IF;
  SELECT id INTO sub FROM public.push_subscriptions WHERE endpoint = _endpoint;
  IF sub IS NULL THEN RETURN 0; END IF;
  IF auth.uid() IS NOT NULL THEN
    UPDATE public.push_subscriptions SET user_id = auth.uid() WHERE id = sub AND user_id IS NULL;
  END IF;
  INSERT INTO public.push_order_links (subscription_id, order_id)
  SELECT sub, o.id
  FROM (SELECT DISTINCT unnest(_ids[1:200]) AS id) o
  WHERE o.id IS NOT NULL AND public.caller_can_access_order(o.id, _tokens)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$;
REVOKE ALL ON FUNCTION public.link_push_orders(text, uuid[], text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.link_push_orders(text, uuid[], text[]) TO anon, authenticated, service_role;

-- Devices of the order's owner: linked devices plus devices of the owning account. Server only.
CREATE OR REPLACE FUNCTION public.order_push_devices(_order_id uuid)
 RETURNS TABLE(id uuid, endpoint text, p256dh text, auth text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT s.id, s.endpoint, s.p256dh, s.auth
  FROM public.push_subscriptions s
  WHERE s.id IN (SELECT l.subscription_id FROM public.push_order_links l WHERE l.order_id = _order_id)
     OR s.user_id = (SELECT o.user_id FROM public.orders o WHERE o.id = _order_id AND o.user_id IS NOT NULL)
  LIMIT 50;
$function$;
REVOKE ALL ON FUNCTION public.order_push_devices(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.order_push_devices(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.notify_order_status_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  k text;
BEGIN
  IF NEW.status::text NOT IN ('pending', 'processing', 'completed') THEN RETURN NULL; END IF;
  IF TG_OP = 'UPDATE' AND OLD.status::text = NEW.status::text THEN RETURN NULL; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.push_subscriptions) THEN RETURN NULL; END IF;
  BEGIN
    SELECT value INTO k FROM public.internal_keys WHERE name = 'order_notify';
    PERFORM net.http_post(
      url := 'https://iraqi-digital-haven.lovable.app/api/public/order-status-push',
      headers := jsonb_build_object('Content-Type', 'application/json', 'X-Notify-Key', coalesce(k, '')),
      body := jsonb_build_object('orderId', NEW.id, 'status', NEW.status::text),
      timeout_milliseconds := 15000);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_order_status_push failed order=% error=%', NEW.id, SQLERRM;
  END;
  RETURN NULL;
END $function$;
REVOKE ALL ON FUNCTION public.notify_order_status_push() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_order_status_push
AFTER INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.notify_order_status_push();