-- Customer WhatsApp order notifications (2026-12-24, preview approved first).
--
-- Ali asked for a bot that messages the customer on WhatsApp when their
-- order is received and again when it is completed. Today WhatsApp
-- (Green API) only alerts the admin (whatsapp_notify_order ->
-- greenapi_admin_phone); this adds the customer side without touching
-- that path or the notify proxy fallback.
--
-- Flow: trigger on orders -> POST /api/public/customer-order-whatsapp
-- with X-Notify-Key -> route validates the key via notify_validate_key,
-- claims the (order, event) slot below so retries/triggers cannot
-- double-send, reads the order via notify_order_bundle and the Green API
-- instance/token via notify_private_settings, then sends to the
-- customer's own normalized Iraqi number. The subscription password is
-- never put in the WhatsApp message; the customer opens «طلباتي» where
-- email/password are tap-to-copy rows. Failures release the claim and
-- never block the order or other notifications (pg_net is async and
-- every step is exception-guarded).

CREATE TABLE IF NOT EXISTS public.customer_whatsapp_sent (
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event text NOT NULL CHECK (event IN ('received', 'completed')),
  claimed_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  PRIMARY KEY (order_id, event)
);

COMMENT ON TABLE public.customer_whatsapp_sent IS
  'Dedupe slots for customer WhatsApp order messages: one row per order per event, claimed before sending and released on failure. Reached only through notify_claim/release/mark_customer_whatsapp.';

REVOKE ALL ON public.customer_whatsapp_sent FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.customer_whatsapp_sent TO service_role;
ALTER TABLE public.customer_whatsapp_sent ENABLE ROW LEVEL SECURITY;

-- Claim the send slot. True only for the first caller; a duplicate
-- trigger/retry gets false and must not send again.
CREATE OR REPLACE FUNCTION public.notify_claim_customer_whatsapp(
  _key text, _order_id uuid, _event text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_claimed boolean;
BEGIN
  IF NOT public.notify_key_ok(_key) OR _event NOT IN ('received', 'completed') THEN
    RETURN false;
  END IF;
  INSERT INTO public.customer_whatsapp_sent (order_id, event)
  VALUES (_order_id, _event)
  ON CONFLICT (order_id, event) DO NOTHING
  RETURNING true INTO v_claimed;
  RETURN COALESCE(v_claimed, false);
END;
$$;

-- Release an unsent claim after a send failure so a later retry can send.
CREATE OR REPLACE FUNCTION public.notify_release_customer_whatsapp(
  _key text, _order_id uuid, _event text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NOT public.notify_key_ok(_key) OR _event NOT IN ('received', 'completed') THEN
    RETURN false;
  END IF;
  DELETE FROM public.customer_whatsapp_sent
   WHERE order_id = _order_id AND event = _event AND sent_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_mark_customer_whatsapp(
  _key text, _order_id uuid, _event text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_count integer;
BEGIN
  IF NOT public.notify_key_ok(_key) OR _event NOT IN ('received', 'completed') THEN
    RETURN false;
  END IF;
  UPDATE public.customer_whatsapp_sent
     SET sent_at = now()
   WHERE order_id = _order_id AND event = _event;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_claim_customer_whatsapp(text, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_release_customer_whatsapp(text, uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_mark_customer_whatsapp(text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.notify_claim_customer_whatsapp(text, uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_release_customer_whatsapp(text, uuid, text)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_mark_customer_whatsapp(text, uuid, text)
  TO anon, authenticated, service_role;

-- Channel toggle, default on; admin can switch it off in notification
-- settings (notify_customer_whatsapp). The route checks it before claiming.
INSERT INTO public.site_settings (key, value)
VALUES ('notify_customer_whatsapp', 'true')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.notify_customer_whatsapp()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  k text;
  v_event text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status::text IN ('cancelled', 'rejected') THEN
      RETURN NULL;
    END IF;
    v_event := CASE
      WHEN NEW.status::text IN ('completed', 'delivered') THEN 'completed'
      ELSE 'received'
    END;
  ELSE
    -- UPDATE OF status: only the transition into completed/delivered.
    IF NEW.status::text NOT IN ('completed', 'delivered')
       OR OLD.status::text IN ('completed', 'delivered') THEN
      RETURN NULL;
    END IF;
    v_event := 'completed';
  END IF;

  BEGIN
    SELECT value INTO k FROM public.internal_keys WHERE name = 'order_notify';
    PERFORM net.http_post(
      url := 'https://www.fpistor.com/api/public/customer-order-whatsapp',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'X-Notify-Key', coalesce(k, '')
      ),
      body := jsonb_build_object('orderId', NEW.id, 'event', v_event),
      timeout_milliseconds := 15000
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'notify_customer_whatsapp failed order=% event=% error=%',
      NEW.id, v_event, SQLERRM;
  END;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_customer_whatsapp() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_customer_whatsapp ON public.orders;
CREATE TRIGGER trg_customer_whatsapp
AFTER INSERT OR UPDATE OF status ON public.orders
FOR EACH ROW EXECUTE FUNCTION public.notify_customer_whatsapp();
