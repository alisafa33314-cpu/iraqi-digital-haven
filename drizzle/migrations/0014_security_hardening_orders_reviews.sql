-- ===== 1. Guest access key for orders =====
ALTER TABLE public.orders ADD COLUMN guest_token_hash text;

-- ===== 2. Reviews: keep the order link private =====
ALTER TABLE public.reviews ADD COLUMN source_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL;
UPDATE public.reviews SET source_order_id = order_id WHERE order_id IS NOT NULL;
CREATE UNIQUE INDEX reviews_source_order_id_unique ON public.reviews (source_order_id) WHERE source_order_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.reviews_fill_from_order()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE o record; pname text;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = NEW.source_order_id;
  IF o.id IS NULL OR o.status <> 'completed'::order_status THEN
    RAISE EXCEPTION 'review_not_allowed';
  END IF;
  NEW.order_id := NULL;
  NEW.customer_name := coalesce(nullif(btrim(o.customer_name), ''), NEW.customer_name);

  IF NEW.product_id IS NOT NULL THEN
    SELECT oi.product_name INTO pname FROM public.order_items oi
      WHERE oi.order_id = NEW.source_order_id AND oi.product_id = NEW.product_id LIMIT 1;
    IF pname IS NULL THEN RAISE EXCEPTION 'product_not_in_order'; END IF;
  ELSE
    SELECT string_agg(oi.product_name, ' + ') INTO pname FROM public.order_items oi
      WHERE oi.order_id = NEW.source_order_id;
  END IF;
  NEW.product_name := pname;
  RETURN NEW;
END; $function$;

UPDATE public.reviews SET order_id = NULL WHERE order_id IS NOT NULL;
COMMENT ON COLUMN public.reviews.order_id IS 'DEPRECATED: replaced by source_order_id (private); always NULL';

DROP POLICY "Insert review for completed order" ON public.reviews;
DROP FUNCTION public.can_review_order(uuid, uuid);

REVOKE ALL ON public.reviews FROM PUBLIC, anon, authenticated;
GRANT SELECT (id, order_id, product_id, customer_name, product_name, rating, comment, created_at)
  ON public.reviews TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_delete_order(_code text, _order_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  PERFORM public.admin_check_code(_code);
  UPDATE public.product_stock
    SET order_id = NULL, is_used = false, used_at = NULL
    WHERE order_id = _order_id;
  DELETE FROM public.reviews WHERE source_order_id = _order_id;
  DELETE FROM public.order_items WHERE order_id = _order_id;
  DELETE FROM public.orders WHERE id = _order_id;
END; $function$;

-- ===== 3. Who may access an order =====
CREATE FUNCTION public.order_guest_hash(_token text)
 RETURNS text LANGUAGE sql IMMUTABLE SET search_path TO ''
AS $function$ SELECT encode(sha256(convert_to(_token, 'UTF8')), 'hex') $function$;

CREATE FUNCTION public.caller_can_access_order(_order_id uuid, _tokens text[])
 RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = _order_id AND (
      (auth.uid() IS NOT NULL AND o.user_id = auth.uid())
      OR (o.guest_token_hash IS NOT NULL AND EXISTS (
            SELECT 1 FROM unnest(coalesce(_tokens, '{}'::text[])) t
            WHERE length(t) BETWEEN 32 AND 200 AND public.order_guest_hash(t) = o.guest_token_hash))
      -- Older guest orders have no key: the order id is the only proof, unless a
      -- public review exposed it before this change.
      OR (o.guest_token_hash IS NULL AND o.user_id IS NULL AND NOT EXISTS (
            SELECT 1 FROM public.reviews r
            WHERE r.source_order_id = o.id AND r.created_at < TIMESTAMPTZ '2026-12-09 17:30:00+00'))
    )
  );
$function$;
REVOKE ALL ON FUNCTION public.order_guest_hash(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.caller_can_access_order(uuid, text[]) FROM PUBLIC, anon, authenticated;

DROP FUNCTION public.get_orders_by_ids(uuid[]);
CREATE FUNCTION public.get_orders_by_ids(_ids uuid[], _tokens text[] DEFAULT NULL)
 RETURNS TABLE(id uuid, customer_name text, customer_phone text, customer_email text, total numeric,
   status order_status, subscription_info text, subscription_image_url text, subscription_image_urls text[],
   rejection_reason text, created_at timestamp with time zone, items jsonb, reviewed boolean)
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT o.id, o.customer_name, o.customer_phone, o.customer_email,
    o.total, o.status, o.subscription_info, o.subscription_image_url, o.subscription_image_urls,
    o.rejection_reason, o.created_at,
    COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'product_name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.unit_price
    )) FROM public.order_items oi WHERE oi.order_id = o.id), '[]'::jsonb) AS items,
    EXISTS (SELECT 1 FROM public.reviews r WHERE r.source_order_id = o.id) AS reviewed
  FROM public.orders o
  WHERE o.id = ANY(_ids) AND public.caller_can_access_order(o.id, _tokens)
  ORDER BY o.created_at DESC;
$function$;
REVOKE ALL ON FUNCTION public.get_orders_by_ids(uuid[], text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_orders_by_ids(uuid[], text[]) TO anon, authenticated, service_role;

DROP FUNCTION public.claim_my_orders(uuid[]);
CREATE FUNCTION public.claim_my_orders(_ids uuid[], _tokens text[] DEFAULT NULL)
 RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _count integer;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  UPDATE public.orders o
  SET user_id = auth.uid(), updated_at = now()
  WHERE o.id = ANY(_ids) AND o.user_id IS NULL
    AND public.caller_can_access_order(o.id, _tokens);
  GET DIAGNOSTICS _count = ROW_COUNT;
  RETURN _count;
END; $function$;
REVOKE ALL ON FUNCTION public.claim_my_orders(uuid[], text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_my_orders(uuid[], text[]) TO authenticated, service_role;

-- Only the verified sign-in email links guest orders; the editable profile phone no longer does.
CREATE OR REPLACE FUNCTION public.claim_my_orders_by_contact()
 RETURNS integer
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _email text;
  _n integer := 0;
BEGIN
  IF _uid IS NULL THEN RETURN 0; END IF;
  SELECT lower(nullif(btrim(email), '')) INTO _email FROM auth.users
    WHERE id = _uid AND email_confirmed_at IS NOT NULL;
  IF _email IS NULL THEN RETURN 0; END IF;
  UPDATE public.orders
  SET user_id = _uid
  WHERE user_id IS NULL AND lower(nullif(btrim(customer_email), '')) = _email;
  GET DIAGNOSTICS _n = ROW_COUNT;
  RETURN _n;
END; $function$;

-- ===== 4. Checkout stores the guest key =====
CREATE FUNCTION public.submit_checkout_v2(_order_id uuid, _items jsonb, _payment_method_id uuid,
  _customer_name text, _customer_phone text, _customer_email text, _payment_proof_url text,
  _customer_ip text, _discount_code text, _expected_total numeric, _guest_token text)
 RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _id uuid;
BEGIN
  IF _guest_token IS NULL OR length(_guest_token) NOT BETWEEN 32 AND 200 THEN
    RAISE EXCEPTION 'invalid_guest_token';
  END IF;
  IF EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id) THEN
    RAISE EXCEPTION 'order_exists';
  END IF;
  _id := public.submit_checkout(_order_id, _items, _payment_method_id, _customer_name, _customer_phone,
    _customer_email, _payment_proof_url, _customer_ip, _discount_code, _expected_total);
  UPDATE public.orders SET guest_token_hash = public.order_guest_hash(_guest_token)
    WHERE id = _id AND guest_token_hash IS NULL;
  RETURN _id;
END; $function$;
REVOKE ALL ON FUNCTION public.submit_checkout_v2(uuid, jsonb, uuid, text, text, text, text, text, text, numeric, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_checkout_v2(uuid, jsonb, uuid, text, text, text, text, text, text, numeric, text) TO anon, authenticated, service_role;

-- ===== 5. Reviews only from the order's customer =====
CREATE FUNCTION public.submit_review(_order_id uuid, _product_id uuid, _rating integer, _comment text, _guest_token text DEFAULT NULL)
 RETURNS uuid
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE _id uuid;
BEGIN
  IF _order_id IS NULL OR NOT public.caller_can_access_order(
       _order_id, CASE WHEN _guest_token IS NULL THEN NULL ELSE ARRAY[_guest_token] END) THEN
    RAISE EXCEPTION 'review_not_allowed';
  END IF;
  IF _rating IS NULL OR _rating < 1 OR _rating > 5 THEN RAISE EXCEPTION 'invalid_rating'; END IF;
  IF length(btrim(coalesce(_comment, ''))) = 0 OR length(_comment) > 1000 THEN
    RAISE EXCEPTION 'invalid_comment';
  END IF;
  IF EXISTS (SELECT 1 FROM public.reviews WHERE source_order_id = _order_id) THEN
    RAISE EXCEPTION 'already_reviewed';
  END IF;
  INSERT INTO public.reviews (source_order_id, product_id, customer_name, rating, comment)
  VALUES (_order_id, _product_id, 'زبون', _rating, btrim(_comment))
  RETURNING id INTO _id;
  RETURN _id;
END; $function$;
REVOKE ALL ON FUNCTION public.submit_review(uuid, uuid, integer, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_review(uuid, uuid, integer, text, text) TO anon, authenticated, service_role;

-- ===== 6. Delivery from stock: admin only, after checking the payment =====
CREATE OR REPLACE FUNCTION public.auto_deliver_order(_order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  it record;
  ids uuid[];
  details text := '';
  claimed uuid[] := '{}';
  ord record;
BEGIN
  SELECT * INTO ord FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF ord IS NULL OR ord.status NOT IN ('pending', 'processing') THEN RETURN false; END IF;

  FOR it IN SELECT product_id, product_name, sum(quantity)::int AS qty
            FROM public.order_items WHERE order_id = _order_id
            GROUP BY product_id, product_name LOOP
    IF it.product_id IS NULL THEN RETURN false; END IF;

    SELECT array_agg(s.id) INTO ids FROM (
      SELECT ps.id FROM public.product_stock ps
      WHERE ps.product_id = it.product_id AND ps.is_used = false
      ORDER BY ps.created_at
      LIMIT it.qty
      FOR UPDATE SKIP LOCKED
    ) s;

    IF ids IS NULL OR array_length(ids,1) < it.qty THEN RETURN false; END IF;

    claimed := claimed || ids;
    details := details || it.product_name || E':\n' ||
      (SELECT string_agg(ps.account_details, E'\n' ORDER BY ps.created_at)
       FROM public.product_stock ps WHERE ps.id = ANY(ids)) || E'\n\n';
  END LOOP;

  IF array_length(claimed,1) IS NULL THEN RETURN false; END IF;

  UPDATE public.product_stock
    SET is_used = true, order_id = _order_id, used_at = now()
    WHERE id = ANY(claimed);

  UPDATE public.orders
    SET status = 'completed', account_details = btrim(details),
        subscription_info = btrim(details), updated_at = now()
    WHERE id = _order_id;

  RETURN true;
END; $function$;
REVOKE ALL ON FUNCTION public.auto_deliver_order(uuid) FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.admin_deliver_from_stock(_code text, _order_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  PERFORM public.admin_check_code(_code);
  RETURN public.auto_deliver_order(_order_id);
END; $function$;
REVOKE ALL ON FUNCTION public.admin_deliver_from_stock(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_deliver_from_stock(text, uuid) TO authenticated, service_role;

-- ===== 7. Block list is no longer testable by visitors =====
DROP POLICY "Anyone insert valid orders" ON public.orders;
CREATE POLICY "Anyone insert valid orders" ON public.orders FOR INSERT TO anon, authenticated
  WITH CHECK (
    ((user_id IS NULL) OR (user_id = auth.uid()))
    AND (length(btrim(customer_name)) > 1)
    AND (length(regexp_replace(customer_phone, '[^0-9]', '', 'g')) >= 7)
    AND (total >= 0)
    AND (status = 'pending'::order_status)
    AND guest_token_hash IS NULL
  );
REVOKE ALL ON FUNCTION public.is_blocked(text, text, text) FROM PUBLIC, anon, authenticated;

-- ===== 8. Role checks only for the caller's own account =====
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
 RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT (_user_id = auth.uid() OR coalesce(auth.role(), '') NOT IN ('anon', 'authenticated'))
    AND EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$function$;

-- ===== 9. New-order notices: the database proves itself to the store server =====
CREATE TABLE public.internal_keys (
  name text PRIMARY KEY,
  value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.internal_keys TO service_role;
REVOKE ALL ON public.internal_keys FROM PUBLIC, anon, authenticated;
ALTER TABLE public.internal_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "No client access to internal keys" ON public.internal_keys
  AS RESTRICTIVE FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);
INSERT INTO public.internal_keys (name, value)
VALUES ('order_notify', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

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