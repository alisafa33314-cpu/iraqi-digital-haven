CREATE TABLE public.wallet_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  amount numeric NOT NULL CHECK (amount > 0 AND amount <= 100000000),
  valid_days integer CHECK (valid_days IS NULL OR valid_days BETWEEN 1 AND 3650),
  redeemed_by uuid,
  redeemed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.wallet_lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL CHECK (amount > 0),
  remaining numeric NOT NULL CHECK (remaining >= 0),
  expires_at timestamptz,
  code_id uuid REFERENCES public.wallet_codes(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (remaining <= amount)
);
CREATE INDEX wallet_lots_user_idx ON public.wallet_lots (user_id);
CREATE INDEX wallet_lots_code_idx ON public.wallet_lots (code_id);
CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount numeric NOT NULL,
  kind text NOT NULL CHECK (kind IN ('topup','purchase','refund','withdraw')),
  order_id uuid,
  lots jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wallet_transactions_user_idx ON public.wallet_transactions (user_id, created_at DESC);
CREATE UNIQUE INDEX wallet_transactions_order_kind_idx ON public.wallet_transactions (order_id, kind) WHERE order_id IS NOT NULL;

-- Reached only through the functions below; no direct client access.
GRANT ALL ON public.wallet_codes, public.wallet_lots, public.wallet_transactions TO service_role;
ALTER TABLE public.wallet_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE FUNCTION public.wallet_balance(_uid uuid) RETURNS numeric
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(sum(remaining), 0) FROM public.wallet_lots
  WHERE user_id = _uid AND remaining > 0 AND (expires_at IS NULL OR expires_at > now());
$$;

-- Takes _amount from the unexpired lots, soonest expiry first; returns what each lot gave.
CREATE FUNCTION public.wallet_take(_uid uuid, _amount numeric) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE l record; left_amount numeric := _amount; take numeric; used jsonb := '[]'::jsonb;
BEGIN
  IF _amount IS NULL OR _amount < 0 THEN RAISE EXCEPTION 'wallet_invalid_amount'; END IF;
  FOR l IN SELECT id, remaining FROM public.wallet_lots
           WHERE user_id = _uid AND remaining > 0 AND (expires_at IS NULL OR expires_at > now())
           ORDER BY expires_at NULLS LAST, created_at, id FOR UPDATE LOOP
    EXIT WHEN left_amount <= 0;
    take := least(l.remaining, left_amount);
    UPDATE public.wallet_lots SET remaining = remaining - take WHERE id = l.id;
    used := used || jsonb_build_object('lot_id', l.id, 'amount', take);
    left_amount := left_amount - take;
  END LOOP;
  IF left_amount > 0 THEN RAISE EXCEPTION 'wallet_insufficient'; END IF;
  RETURN used;
END; $$;

CREATE FUNCTION public.my_wallet() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid();
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  RETURN jsonb_build_object(
    'balance', public.wallet_balance(_uid),
    'lots', coalesce((SELECT jsonb_agg(jsonb_build_object('remaining', remaining, 'expires_at', expires_at) ORDER BY expires_at NULLS LAST, created_at)
                      FROM public.wallet_lots WHERE user_id = _uid AND remaining > 0 AND (expires_at IS NULL OR expires_at > now())), '[]'::jsonb),
    'transactions', coalesce((SELECT jsonb_agg(jsonb_build_object('id', x.id, 'amount', x.amount, 'kind', x.kind, 'created_at', x.created_at) ORDER BY x.created_at DESC)
                      FROM (SELECT id, amount, kind, created_at FROM public.wallet_transactions WHERE user_id = _uid ORDER BY created_at DESC LIMIT 30) x), '[]'::jsonb));
END; $$;

CREATE FUNCTION public.redeem_wallet_code(_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); c public.wallet_codes%ROWTYPE; _lot uuid; _exp timestamptz;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF _code IS NULL OR char_length(_code) > 64 THEN RAISE EXCEPTION 'wallet_code_invalid'; END IF;
  SELECT * INTO c FROM public.wallet_codes WHERE code = upper(regexp_replace(_code, '\s', '', 'g')) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'wallet_code_invalid'; END IF;
  IF c.redeemed_by IS NOT NULL THEN RAISE EXCEPTION 'wallet_code_used'; END IF;
  _exp := CASE WHEN c.valid_days IS NULL THEN NULL ELSE now() + make_interval(days => c.valid_days) END;
  UPDATE public.wallet_codes SET redeemed_by = _uid, redeemed_at = now() WHERE id = c.id;
  INSERT INTO public.wallet_lots (user_id, amount, remaining, expires_at, code_id) VALUES (_uid, c.amount, c.amount, _exp, c.id) RETURNING id INTO _lot;
  INSERT INTO public.wallet_transactions (user_id, amount, kind, lots) VALUES (_uid, c.amount, 'topup', jsonb_build_array(jsonb_build_object('lot_id', _lot, 'amount', c.amount)));
  RETURN jsonb_build_object('amount', c.amount, 'expires_at', _exp, 'balance', public.wallet_balance(_uid));
END; $$;

-- Same atomic order creation as submit_checkout, paid from the signed-in customer's balance.
CREATE FUNCTION public.submit_checkout_wallet(_order_id uuid, _items jsonb, _customer_name text, _customer_phone text, _customer_email text, _customer_ip text, _discount_code text, _expected_total numeric, _guest_token text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); quote jsonb; item jsonb; _total numeric; used jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
  IF length(btrim(_customer_name)) < 2 OR length(regexp_replace(_customer_phone,'[^0-9]','','g')) < 7 THEN RAISE EXCEPTION 'invalid_customer'; END IF;
  IF public.my_checkout_blocked('{}','{}',_customer_ip) OR public.is_blocked(_customer_ip,_customer_phone,_customer_email) THEN RAISE EXCEPTION 'order_rejected'; END IF;
  IF _guest_token IS NULL OR length(_guest_token) NOT BETWEEN 32 AND 200 THEN RAISE EXCEPTION 'invalid_guest_token'; END IF;
  IF EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id) THEN RAISE EXCEPTION 'order_exists'; END IF;
  IF nullif(public.normalize_discount_code(_discount_code),'') IS NOT NULL THEN
    PERFORM id FROM public.discount_codes WHERE code=public.normalize_discount_code(_discount_code) FOR UPDATE;
  END IF;
  PERFORM id FROM public.products WHERE id IN (SELECT (value->>'product_id')::uuid FROM jsonb_array_elements(_items)) ORDER BY id FOR SHARE;
  quote := public.discount_quote(_discount_code,_items,NULL);
  _total := (quote->>'total')::numeric;
  IF _expected_total IS NULL OR _expected_total <> _total THEN RAISE EXCEPTION 'checkout_total_changed'; END IF;
  used := public.wallet_take(_uid, _total);
  INSERT INTO public.orders(id,user_id,customer_name,customer_phone,customer_email,customer_ip,delivery_info,payment_method_name,total)
  VALUES (_order_id,_uid,btrim(_customer_name),btrim(_customer_phone),nullif(btrim(_customer_email),''),_customer_ip,'طريقة الدفع: رصيد الحساب','رصيد الحساب',_total);
  FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
    INSERT INTO public.order_items(order_id,product_id,product_name,quantity,unit_price) VALUES (_order_id,(item->>'product_id')::uuid,'product',(item->>'quantity')::integer,0);
  END LOOP;
  UPDATE public.orders SET discount_code=quote->>'code',discount_amount=(quote->>'discount_amount')::numeric,total=_total,checkout_finalized=true,guest_token_hash=public.order_guest_hash(_guest_token) WHERE id=_order_id;
  IF quote->>'code' IS NOT NULL THEN UPDATE public.discount_codes SET used_count=used_count+1 WHERE code=quote->>'code'; END IF;
  INSERT INTO public.wallet_transactions (user_id, amount, kind, order_id, lots) VALUES (_uid, -_total, 'purchase', _order_id, used);
  RETURN _order_id;
END; $$;

-- A rejected balance-paid order gives the amount back to the same top-ups, once; it cannot be reopened afterwards.
CREATE FUNCTION public.wallet_refund_cancelled_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE tx public.wallet_transactions%ROWTYPE; part jsonb;
BEGIN
  IF NEW.status = 'cancelled' AND OLD.status <> 'cancelled' THEN
    SELECT * INTO tx FROM public.wallet_transactions WHERE order_id = NEW.id AND kind = 'purchase';
    IF FOUND AND NOT EXISTS (SELECT 1 FROM public.wallet_transactions WHERE order_id = NEW.id AND kind = 'refund') THEN
      FOR part IN SELECT value FROM jsonb_array_elements(tx.lots) LOOP
        UPDATE public.wallet_lots SET remaining = least(amount, remaining + (part->>'amount')::numeric) WHERE id = (part->>'lot_id')::uuid;
      END LOOP;
      INSERT INTO public.wallet_transactions (user_id, amount, kind, order_id, lots) VALUES (tx.user_id, -tx.amount, 'refund', NEW.id, tx.lots);
    END IF;
  ELSIF OLD.status = 'cancelled' AND NEW.status <> 'cancelled'
        AND EXISTS (SELECT 1 FROM public.wallet_transactions WHERE order_id = NEW.id AND kind = 'refund') THEN
    RAISE EXCEPTION 'wallet_order_refunded';
  END IF;
  RETURN NEW;
END; $$;
CREATE TRIGGER trg_wallet_refund_cancelled_order BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.wallet_refund_cancelled_order();

CREATE FUNCTION public.admin_create_wallet_codes(_amount numeric, _valid_days integer, _count integer)
RETURNS TABLE(id uuid, code text) LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE i integer; raw text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  IF _amount IS NULL OR _amount <= 0 OR _amount > 100000000 OR _amount <> round(_amount)
     OR (_valid_days IS NOT NULL AND _valid_days NOT BETWEEN 1 AND 3650)
     OR _count IS NULL OR _count NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'wallet_invalid_code'; END IF;
  FOR i IN 1.._count LOOP
    raw := upper(replace(gen_random_uuid()::text, '-', ''));
    RETURN QUERY INSERT INTO public.wallet_codes (code, amount, valid_days)
      VALUES (substr(raw,1,4)||'-'||substr(raw,5,4)||'-'||substr(raw,9,4)||'-'||substr(raw,13,4), _amount, _valid_days)
      RETURNING wallet_codes.id, wallet_codes.code;
  END LOOP;
END; $$;

CREATE FUNCTION public.admin_wallet_codes()
RETURNS TABLE(id uuid, code text, amount numeric, valid_days integer, created_at timestamptz, redeemed_at timestamptz, redeemed_email text, redeemed_name text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN QUERY SELECT c.id, c.code, c.amount, c.valid_days, c.created_at, c.redeemed_at, u.email::text, p.full_name
    FROM public.wallet_codes c
    LEFT JOIN auth.users u ON u.id = c.redeemed_by
    LEFT JOIN public.profiles p ON p.id = c.redeemed_by
    ORDER BY c.created_at DESC, c.code LIMIT 500;
END; $$;

CREATE FUNCTION public.admin_delete_wallet_code(_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  DELETE FROM public.wallet_codes WHERE id = _id AND redeemed_by IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'wallet_code_used'; END IF;
END; $$;

CREATE FUNCTION public.admin_wallet_holders()
RETURNS TABLE(user_id uuid, email text, full_name text, balance numeric, next_expiry timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  RETURN QUERY SELECT l.user_id, u.email::text, p.full_name, sum(l.remaining), min(l.expires_at)
    FROM public.wallet_lots l
    LEFT JOIN auth.users u ON u.id = l.user_id
    LEFT JOIN public.profiles p ON p.id = l.user_id
    WHERE l.remaining > 0 AND (l.expires_at IS NULL OR l.expires_at > now())
    GROUP BY l.user_id, u.email, p.full_name
    ORDER BY sum(l.remaining) DESC;
END; $$;

-- Withdraws _amount (or the whole balance when NULL) from one customer; returns the amount withdrawn.
CREATE FUNCTION public.admin_withdraw_wallet(_user_id uuid, _amount numeric DEFAULT NULL) RETURNS numeric
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _take numeric; used jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
  PERFORM id FROM public.wallet_lots WHERE user_id = _user_id ORDER BY id FOR UPDATE;
  _take := coalesce(_amount, public.wallet_balance(_user_id));
  IF _take <= 0 THEN RAISE EXCEPTION 'wallet_invalid_amount'; END IF;
  used := public.wallet_take(_user_id, _take);
  INSERT INTO public.wallet_transactions (user_id, amount, kind, lots) VALUES (_user_id, -_take, 'withdraw', used);
  RETURN _take;
END; $$;

REVOKE EXECUTE ON FUNCTION public.wallet_balance(uuid) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.wallet_take(uuid, numeric) FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.wallet_refund_cancelled_order() FROM public, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.my_wallet() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.redeem_wallet_code(text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.submit_checkout_wallet(uuid, jsonb, text, text, text, text, text, numeric, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_create_wallet_codes(numeric, integer, integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_wallet_codes() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_delete_wallet_code(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_wallet_holders() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_withdraw_wallet(uuid, numeric) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_wallet() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.redeem_wallet_code(text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_checkout_wallet(uuid, jsonb, text, text, text, text, text, numeric, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_create_wallet_codes(numeric, integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_wallet_codes() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_delete_wallet_code(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_wallet_holders() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_withdraw_wallet(uuid, numeric) TO authenticated, service_role;