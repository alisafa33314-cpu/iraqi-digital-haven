CREATE OR REPLACE FUNCTION public.normalize_discount_code(_code text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = public AS $$
  SELECT upper(btrim(regexp_replace(coalesce(_code, ''), '\s+', ' ', 'g')));
$$;
REVOKE ALL ON FUNCTION public.normalize_discount_code(text) FROM PUBLIC;

ALTER TABLE public.discount_codes DROP CONSTRAINT discount_codes_code_check;
ALTER TABLE public.discount_codes ADD CONSTRAINT discount_codes_code_check CHECK (
  code = upper(btrim(code))
  AND code ~ '^[\p{L}\p{N}][\p{L}\p{N}_ -]{0,49}$'
  AND code !~ '  '
);

CREATE OR REPLACE FUNCTION public.discount_quote(_code text, _items jsonb, _payment_method_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.discount_codes%ROWTYPE; item jsonb; p public.products%ROWTYPE; q integer; sub numeric := 0; eligible numeric := 0; amount numeric := 0; rate numeric := 0;
BEGIN
 IF jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_cart'; END IF;
 IF nullif(public.normalize_discount_code(_code),'') IS NOT NULL THEN
  SELECT * INTO d FROM public.discount_codes WHERE code = public.normalize_discount_code(_code);
  IF NOT FOUND OR NOT d.is_active THEN RAISE EXCEPTION 'discount_invalid'; END IF;
  IF d.max_uses IS NOT NULL AND d.used_count >= d.max_uses THEN RAISE EXCEPTION 'discount_exhausted'; END IF;
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
  IF (item->>'quantity') IS NULL OR (item->>'quantity') !~ '^[0-9]+$' THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
  q := (item->>'quantity')::integer;
  IF q NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
  SELECT * INTO p FROM public.products WHERE id=(item->>'product_id')::uuid AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_product'; END IF;
  sub := sub + p.price*q;
  IF d.id IS NOT NULL AND (d.applies_to_all OR p.id=ANY(d.product_ids)) THEN eligible := eligible + p.price*q; END IF;
 END LOOP;
 IF d.id IS NOT NULL THEN
  IF eligible <= 0 THEN RAISE EXCEPTION 'discount_not_applicable'; END IF;
  amount := least(eligible, round(CASE WHEN d.discount_type='percentage' THEN eligible*d.discount_value/100 ELSE d.discount_value END));
 END IF;
 IF _payment_method_id IS NOT NULL THEN
  SELECT tax INTO rate FROM public.payment_methods WHERE id=_payment_method_id AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'invalid_payment_method'; END IF;
 END IF;
 RETURN jsonb_build_object('code',d.code,'subtotal',sub,'discount_amount',amount,'tax',round((sub-amount)*rate),'total',round((sub-amount)*(1+rate)));
END; $$;
REVOKE ALL ON FUNCTION public.discount_quote(text,jsonb,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.discount_quote(text,jsonb,uuid) TO anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.submit_checkout(_order_id uuid, _items jsonb, _payment_method_id uuid, _customer_name text, _customer_phone text, _customer_email text, _payment_proof_url text, _customer_ip text, _discount_code text, _expected_total numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE quote jsonb; method public.payment_methods%ROWTYPE; item jsonb;
BEGIN
 IF length(btrim(_customer_name)) < 2 OR length(regexp_replace(_customer_phone,'[^0-9]','','g')) < 7 OR nullif(btrim(_payment_proof_url),'') IS NULL THEN RAISE EXCEPTION 'invalid_customer'; END IF;
 IF public.is_blocked(_customer_ip,_customer_phone,_customer_email) THEN RAISE EXCEPTION 'order_rejected'; END IF;
 IF nullif(public.normalize_discount_code(_discount_code),'') IS NOT NULL THEN
  PERFORM id FROM public.discount_codes WHERE code = public.normalize_discount_code(_discount_code) FOR UPDATE;
 END IF;
 SELECT * INTO method FROM public.payment_methods WHERE id=_payment_method_id AND is_active FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'invalid_payment_method'; END IF;
 PERFORM id FROM public.products WHERE id IN (SELECT (value->>'product_id')::uuid FROM jsonb_array_elements(_items)) ORDER BY id FOR SHARE;
 quote := public.discount_quote(_discount_code,_items,_payment_method_id);
 IF _expected_total IS NULL OR _expected_total <> (quote->>'total')::numeric THEN RAISE EXCEPTION 'checkout_total_changed'; END IF;
 INSERT INTO public.orders(id,user_id,customer_name,customer_phone,customer_email,customer_ip,delivery_info,payment_method_name,payment_proof_url,total)
 VALUES (_order_id,auth.uid(),btrim(_customer_name),btrim(_customer_phone),nullif(btrim(_customer_email),''),_customer_ip,'طريقة الدفع: '||method.name,method.name,_payment_proof_url,(quote->>'total')::numeric);
 FOR item IN SELECT value FROM jsonb_array_elements(_items) LOOP
  INSERT INTO public.order_items(order_id,product_id,product_name,quantity,unit_price) VALUES (_order_id,(item->>'product_id')::uuid,'product',(item->>'quantity')::integer,0);
 END LOOP;
 UPDATE public.orders SET discount_code=quote->>'code', discount_amount=(quote->>'discount_amount')::numeric, total=(quote->>'total')::numeric, checkout_finalized=true WHERE id=_order_id;
 IF quote->>'code' IS NOT NULL THEN UPDATE public.discount_codes SET used_count=used_count+1 WHERE code=quote->>'code'; END IF;
 RETURN _order_id;
END; $$;
REVOKE ALL ON FUNCTION public.submit_checkout(uuid,jsonb,uuid,text,text,text,text,text,text,numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_checkout(uuid,jsonb,uuid,text,text,text,text,text,text,numeric) TO anon,authenticated,service_role;