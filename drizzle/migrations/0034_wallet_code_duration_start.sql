ALTER TABLE public.wallet_codes ADD COLUMN duration_start text NOT NULL DEFAULT 'redemption' CHECK (duration_start IN ('creation','redemption'));

CREATE FUNCTION public.wallet_code_expiry(_created_at timestamptz, _redeemed_at timestamptz, _valid_days integer, _duration_start text) RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path = public AS $$
 SELECT CASE WHEN _valid_days IS NULL THEN NULL ELSE (CASE WHEN _duration_start = 'creation' THEN _created_at ELSE _redeemed_at END) + (_valid_days * interval '24 hours') END;
$$;
REVOKE ALL ON FUNCTION public.wallet_code_expiry(timestamptz,timestamptz,integer,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.wallet_code_expiry(timestamptz,timestamptz,integer,text) TO authenticated;

CREATE FUNCTION public.admin_create_wallet_codes_v2(_amount numeric, _valid_days integer, _count integer, _duration_start text) RETURNS TABLE(id uuid, code text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE i integer; raw text;
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
 IF _amount IS NULL OR _amount <= 0 OR _amount > 100000000 OR _amount <> round(_amount)
 OR (_valid_days IS NOT NULL AND _valid_days NOT BETWEEN 1 AND 3650)
 OR _count IS NULL OR _count NOT BETWEEN 1 AND 50
 OR _duration_start IS NULL OR _duration_start NOT IN ('creation','redemption') THEN RAISE EXCEPTION 'wallet_invalid_code'; END IF;
 FOR i IN 1.._count LOOP
 raw := upper(replace(gen_random_uuid()::text, '-', ''));
 RETURN QUERY INSERT INTO public.wallet_codes (code, amount, valid_days, duration_start)
 VALUES (substr(raw,1,4)||'-'||substr(raw,5,4)||'-'||substr(raw,9,4)||'-'||substr(raw,13,4), _amount, _valid_days, _duration_start) RETURNING wallet_codes.id, wallet_codes.code;
 END LOOP;
END; $$;

CREATE FUNCTION public.admin_wallet_codes_v2() RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
 IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN RAISE EXCEPTION 'not_allowed'; END IF;
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.created_at DESC, x.code) FROM (
 SELECT c.id, c.code, c.amount, c.valid_days, c.duration_start, c.created_at, c.redeemed_at, u.email::text AS redeemed_email, p.full_name AS redeemed_name,
 public.wallet_code_expiry(c.created_at,c.redeemed_at,c.valid_days,c.duration_start) AS expires_at
 FROM public.wallet_codes c LEFT JOIN auth.users u ON u.id=c.redeemed_by LEFT JOIN public.profiles p ON p.id=c.redeemed_by
 ORDER BY c.created_at DESC, c.code LIMIT 500) x), '[]'::jsonb);
END; $$;

CREATE OR REPLACE FUNCTION public.redeem_wallet_code(_code text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _uid uuid := auth.uid(); c public.wallet_codes%ROWTYPE; _lot uuid; _exp timestamptz;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 IF _code IS NULL OR char_length(_code) > 64 THEN RAISE EXCEPTION 'wallet_code_invalid'; END IF;
 SELECT * INTO c FROM public.wallet_codes WHERE code = upper(regexp_replace(_code, '\s', '', 'g')) FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'wallet_code_invalid'; END IF;
 IF c.redeemed_by IS NOT NULL THEN RAISE EXCEPTION 'wallet_code_used'; END IF;
 _exp := public.wallet_code_expiry(c.created_at,now(),c.valid_days,c.duration_start);
 IF _exp IS NOT NULL AND _exp <= now() THEN RAISE EXCEPTION 'wallet_code_expired'; END IF;
 UPDATE public.wallet_codes SET redeemed_by = _uid, redeemed_at = now() WHERE id = c.id;
 INSERT INTO public.wallet_lots (user_id, amount, remaining, expires_at, code_id) VALUES (_uid, c.amount, c.amount, _exp, c.id) RETURNING id INTO _lot;
 INSERT INTO public.wallet_transactions (user_id, amount, kind, lots) VALUES (_uid, c.amount, 'topup', jsonb_build_array(jsonb_build_object('lot_id', _lot, 'amount', c.amount)));
 RETURN jsonb_build_object('amount', c.amount, 'expires_at', _exp, 'balance', public.wallet_balance(_uid));
END; $$;
REVOKE ALL ON FUNCTION public.admin_create_wallet_codes_v2(numeric,integer,integer,text), public.admin_wallet_codes_v2() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_wallet_codes_v2(numeric,integer,integer,text), public.admin_wallet_codes_v2() TO authenticated;