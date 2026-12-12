CREATE TABLE public.customer_coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  discount_code_id uuid NOT NULL REFERENCES public.discount_codes(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, discount_code_id)
);
CREATE INDEX customer_coupons_code_idx ON public.customer_coupons (discount_code_id);

GRANT SELECT, INSERT, DELETE ON public.customer_coupons TO authenticated;
GRANT ALL ON public.customer_coupons TO service_role;
ALTER TABLE public.customer_coupons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage customer coupons" ON public.customer_coupons
  FOR ALL TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin'::public.app_role)))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin'::public.app_role)));

-- The signed-in customer's own coupons only; never the store's code list.
CREATE FUNCTION public.my_coupons()
RETURNS TABLE(id uuid, code text, discount_type text, discount_value numeric, usable boolean, sent_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT cc.id, d.code, d.discount_type, d.discount_value,
         d.is_active AND (d.max_uses IS NULL OR d.used_count < d.max_uses),
         cc.created_at
  FROM public.customer_coupons cc
  JOIN public.discount_codes d ON d.id = cc.discount_code_id
  WHERE cc.user_id = auth.uid()
  ORDER BY cc.created_at DESC;
$$;

CREATE FUNCTION public.admin_send_coupon(_code_id uuid, _email text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid uuid;
  _id uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'not_allowed';
  END IF;
  IF _email IS NULL OR char_length(_email) > 255 THEN
    RAISE EXCEPTION 'customer_not_found';
  END IF;
  SELECT u.id INTO _uid FROM auth.users u WHERE lower(u.email) = lower(btrim(_email)) LIMIT 1;
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'customer_not_found';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.discount_codes WHERE id = _code_id) THEN
    RAISE EXCEPTION 'discount_invalid';
  END IF;
  INSERT INTO public.customer_coupons (user_id, discount_code_id) VALUES (_uid, _code_id)
    ON CONFLICT (user_id, discount_code_id) DO NOTHING RETURNING id INTO _id;
  IF _id IS NULL THEN
    RAISE EXCEPTION 'coupon_already_sent';
  END IF;
  RETURN _id;
END;
$$;

CREATE FUNCTION public.admin_coupon_customers(_code_id uuid)
RETURNS TABLE(id uuid, email text, full_name text, sent_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'not_allowed';
  END IF;
  RETURN QUERY
    SELECT cc.id, u.email::text, p.full_name, cc.created_at
    FROM public.customer_coupons cc
    LEFT JOIN auth.users u ON u.id = cc.user_id
    LEFT JOIN public.profiles p ON p.id = cc.user_id
    WHERE cc.discount_code_id = _code_id
    ORDER BY cc.created_at DESC;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.my_coupons() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_send_coupon(uuid, text) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.admin_coupon_customers(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.my_coupons() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_send_coupon(uuid, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_coupon_customers(uuid) TO authenticated, service_role;