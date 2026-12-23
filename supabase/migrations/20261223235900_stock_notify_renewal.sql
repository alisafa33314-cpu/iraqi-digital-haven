-- Back-in-stock notify-me + renewal reminders (approved by Ali 2026-12-23).
-- NOT applied yet: apply via Lovable query_database, then push the code.
--
-- Design follows the notify-RPC pattern (20261223160000): the site routes
-- authenticate with the internal X-Notify-Key validated inside the DB, so
-- no service_role credential is needed on Vercel. Emails are rendered by
-- the site routes (luxury templates) and enqueued via notify_enqueue_email;
-- this migration only stores requests, claims work items deduplicated, and
-- pokes the routes (restock trigger + daily pg_cron) with net.http_post.
--
-- Renewal expiry limitation: orders has no delivered_at/expiry/duration
-- columns. Candidates use completed orders' updated_at as the approximate
-- delivery time; the route derives duration from the product name/variant
-- label (same parser as the storefront filters) and only reminds when
-- expiry is within 3 days and not passed. One reminder per order item,
-- enforced by renewal_reminders_sent primary key.

CREATE TABLE IF NOT EXISTS public.stock_notify_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  email text NOT NULL,
  phone text,
  created_at timestamptz NOT NULL DEFAULT now(),
  notified_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_notify_pending_unique
  ON public.stock_notify_requests (product_id, email)
  WHERE notified_at IS NULL;
CREATE INDEX IF NOT EXISTS stock_notify_product_idx
  ON public.stock_notify_requests (product_id) WHERE notified_at IS NULL;
ALTER TABLE public.stock_notify_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.stock_notify_requests FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.stock_notify_requests TO service_role;

CREATE TABLE IF NOT EXISTS public.renewal_reminders_sent (
  order_item_id uuid PRIMARY KEY REFERENCES public.order_items(id) ON DELETE CASCADE,
  order_id uuid NOT NULL,
  product_id uuid,
  email text NOT NULL,
  expiry_at timestamptz NOT NULL,
  reminded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.renewal_reminders_sent ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.renewal_reminders_sent FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.renewal_reminders_sent TO service_role;

-- Public: leave an email (phone optional) for an out-of-stock product.
-- No public read anywhere: rows are only reachable through definer RPCs.
CREATE OR REPLACE FUNCTION public.request_stock_notify(
  _product_id uuid, _email text, _phone text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email text := lower(trim(COALESCE(_email, '')));
  v_phone text := NULLIF(regexp_replace(COALESCE(_phone, ''), '[^0-9]', '', 'g'), '');
  v_available boolean;
  v_id uuid;
BEGIN
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_email');
  END IF;
  IF v_phone IS NOT NULL AND length(v_phone) NOT BETWEEN 7 AND 15 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'invalid_phone');
  END IF;
  SELECT (p.is_active AND COALESCE(p.stock, 0) > 0) INTO v_available
    FROM public.products p WHERE p.id = _product_id;
  IF v_available IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'product_not_found');
  END IF;
  IF v_available THEN
    RETURN jsonb_build_object('ok', false, 'error', 'already_available');
  END IF;
  IF (SELECT count(*) FROM public.stock_notify_requests
       WHERE email = v_email AND notified_at IS NULL) >= 20 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'too_many_requests');
  END IF;
  INSERT INTO public.stock_notify_requests (product_id, email, phone)
  VALUES (_product_id, v_email, v_phone)
  ON CONFLICT (product_id, email) WHERE notified_at IS NULL DO NOTHING
  RETURNING id INTO v_id;
  RETURN jsonb_build_object('ok', true,
    'status', CASE WHEN v_id IS NULL THEN 'already_waiting' ELSE 'waiting' END);
END;
$$;

-- Admin: waiting counts per product (no emails/phones exposed).
CREATE OR REPLACE FUNCTION public.admin_stock_notify_counts(_code text)
RETURNS TABLE(product_id uuid, waiting integer)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
BEGIN
  PERFORM public.admin_check_code(_code);
  RETURN QUERY
    SELECT r.product_id, count(*)::int
      FROM public.stock_notify_requests r
     WHERE r.notified_at IS NULL
     GROUP BY r.product_id;
END;
$$;

-- Route (internal key): claim pending requests for a product that is
-- available again. Claimed rows are marked notified; the route releases
-- any whose email enqueue failed via notify_release_restock.
CREATE OR REPLACE FUNCTION public.notify_claim_restock(_key text, _product_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_product jsonb;
  v_requests jsonb;
BEGIN
  IF NOT public.notify_key_ok(_key) THEN
    RETURN NULL;
  END IF;
  SELECT jsonb_build_object('id', p.id, 'name', p.name, 'price', p.price,
                            'description', p.description, 'variant_label', p.variant_label)
    INTO v_product
    FROM public.products p
   WHERE p.id = _product_id AND p.is_active AND COALESCE(p.stock, 0) > 0;
  IF v_product IS NULL THEN
    RETURN jsonb_build_object('product', NULL, 'requests', '[]'::jsonb);
  END IF;
  WITH claimed AS (
    UPDATE public.stock_notify_requests r
       SET notified_at = now()
     WHERE r.id IN (
       SELECT id FROM public.stock_notify_requests
        WHERE product_id = _product_id AND notified_at IS NULL
        ORDER BY created_at
        LIMIT 200
        FOR UPDATE SKIP LOCKED
     )
    RETURNING r.id, r.email
  )
  SELECT COALESCE(jsonb_agg(jsonb_build_object('id', id, 'email', email)), '[]'::jsonb)
    INTO v_requests FROM claimed;
  RETURN jsonb_build_object('product', v_product, 'requests', v_requests);
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_release_restock(_key text, _ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_count integer;
BEGIN
  IF NOT public.notify_key_ok(_key) OR _ids IS NULL THEN
    RETURN 0;
  END IF;
  UPDATE public.stock_notify_requests
     SET notified_at = NULL
   WHERE id = ANY (_ids[1:200]);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Route (internal key): completed-order items that may be due a renewal
-- reminder. Duration/expiry filtering happens in the route (Arabic name
-- parsing lives in TypeScript). Excludes items already reminded and
-- customers who bought the same product again in a newer completed order.
CREATE OR REPLACE FUNCTION public.notify_renewal_candidates(_key text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_out jsonb;
BEGIN
  IF NOT public.notify_key_ok(_key) THEN
    RETURN NULL;
  END IF;
  SELECT COALESCE(jsonb_agg(c ORDER BY c.delivered_at), '[]'::jsonb) INTO v_out
  FROM (
    SELECT jsonb_build_object(
             'order_item_id', i.id,
             'order_id', o.id,
             'customer_name', o.customer_name,
             'customer_email', o.customer_email,
             'delivered_at', o.updated_at,
             'product_id', p.id,
             'product_name', COALESCE(p.name, i.product_name),
             'product_description', COALESCE(p.description, ''),
             'variant_label', p.variant_label,
             'price', COALESCE(p.price, i.unit_price)
           ) AS c,
           o.updated_at AS delivered_at
      FROM public.order_items i
      JOIN public.orders o ON o.id = i.order_id
      LEFT JOIN public.products p ON p.id = i.product_id
     WHERE o.status = 'completed'
       AND o.customer_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'
       AND o.updated_at > now() - interval '400 days'
       AND NOT EXISTS (SELECT 1 FROM public.renewal_reminders_sent s
                        WHERE s.order_item_id = i.id)
       AND NOT EXISTS (
         SELECT 1 FROM public.order_items i2
           JOIN public.orders o2 ON o2.id = i2.order_id
          WHERE o2.status = 'completed'
            AND lower(o2.customer_email) = lower(o.customer_email)
            AND i2.product_id IS NOT DISTINCT FROM i.product_id
            AND o2.updated_at > o.updated_at
       )
     ORDER BY o.updated_at
     LIMIT 500
  ) s;
  RETURN v_out;
END;
$$;

-- Route (internal key): claim one renewal reminder (dedupe by order item).
CREATE OR REPLACE FUNCTION public.notify_claim_renewal(
  _key text, _order_item_id uuid, _expiry_at timestamptz
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_id uuid;
BEGIN
  IF NOT public.notify_key_ok(_key) THEN
    RETURN false;
  END IF;
  INSERT INTO public.renewal_reminders_sent (order_item_id, order_id, product_id, email, expiry_at)
  SELECT i.id, o.id, i.product_id, lower(o.customer_email), _expiry_at
    FROM public.order_items i
    JOIN public.orders o ON o.id = i.order_id
   WHERE i.id = _order_item_id AND o.status = 'completed'
  ON CONFLICT (order_item_id) DO NOTHING
  RETURNING order_item_id INTO v_id;
  RETURN v_id IS NOT NULL;
END;
$$;

-- Allow the two new templates through the existing enqueue RPC.
DO $do$
DECLARE d text;
BEGIN
  SELECT pg_get_functiondef(oid) INTO d
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace AND proname = 'notify_enqueue_email';
  IF d IS NULL THEN
    RAISE EXCEPTION 'notify_enqueue_email not found; apply 20261223160000 first';
  END IF;
  IF position('back-in-stock' IN d) = 0 THEN
    d := replace(d,
      '(''order-received'', ''order-delivered'', ''new-order-admin'')',
      '(''order-received'', ''order-delivered'', ''new-order-admin'', ''back-in-stock'', ''renewal-reminder'')');
    IF position('back-in-stock' IN d) = 0 THEN
      RAISE EXCEPTION 'template allowlist pattern not found in notify_enqueue_email';
    END IF;
    EXECUTE d;
  END IF;
END $do$;

-- Poke the site route when a product becomes available again.
CREATE OR REPLACE FUNCTION public.stock_notify_on_restock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_key text;
BEGIN
  IF (NOT OLD.is_active OR COALESCE(OLD.stock, 0) <= 0)
     AND NEW.is_active AND COALESCE(NEW.stock, 0) > 0
     AND EXISTS (SELECT 1 FROM public.stock_notify_requests
                  WHERE product_id = NEW.id AND notified_at IS NULL) THEN
    SELECT value INTO v_key FROM public.internal_keys WHERE name = 'order_notify';
    IF COALESCE(v_key, '') <> '' THEN
      PERFORM net.http_post(
        url := 'https://www.fpistor.com/api/public/restock-notify',
        headers := jsonb_build_object('Content-Type', 'application/json',
                                      'X-Notify-Key', v_key),
        body := jsonb_build_object('productId', NEW.id)
      );
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_stock_notify_on_restock ON public.products;
CREATE TRIGGER trg_stock_notify_on_restock
  AFTER UPDATE OF is_active, stock ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.stock_notify_on_restock();

-- Daily renewal scan: 06:15 UTC = 09:15 Baghdad.
CREATE OR REPLACE FUNCTION public.notify_renewal_cron()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_key text;
BEGIN
  SELECT value INTO v_key FROM public.internal_keys WHERE name = 'order_notify';
  IF COALESCE(v_key, '') <> '' THEN
    PERFORM net.http_post(
      url := 'https://www.fpistor.com/api/public/renewal-reminders',
      headers := jsonb_build_object('Content-Type', 'application/json',
                                    'X-Notify-Key', v_key),
      body := '{}'::jsonb
    );
  END IF;
END;
$$;

DO $do$
BEGIN
  BEGIN
    PERFORM cron.unschedule('fpistor-renewal-reminders');
  EXCEPTION WHEN OTHERS THEN
    NULL;
  END;
  PERFORM cron.schedule('fpistor-renewal-reminders', '15 6 * * *',
                        'SELECT public.notify_renewal_cron()');
END $do$;

REVOKE ALL ON FUNCTION public.request_stock_notify(uuid, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_stock_notify_counts(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_claim_restock(text, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_release_restock(text, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_renewal_candidates(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.notify_claim_renewal(text, uuid, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.stock_notify_on_restock() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_renewal_cron() FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.request_stock_notify(uuid, text, text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_stock_notify_counts(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_claim_restock(text, uuid) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_release_restock(text, uuid[]) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_renewal_candidates(text) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.notify_claim_renewal(text, uuid, timestamptz) TO anon, authenticated, service_role;
