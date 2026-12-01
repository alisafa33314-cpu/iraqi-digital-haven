CREATE TABLE public.discount_codes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE,
 discount_type text NOT NULL CHECK (discount_type IN ('percentage','fixed')),
 discount_value numeric NOT NULL CHECK (discount_value > 0 AND discount_value <> 'NaN'::numeric),
 applies_to_all boolean NOT NULL DEFAULT true, product_ids uuid[] NOT NULL DEFAULT '{}',
 max_uses integer CHECK (max_uses > 0), used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK (code = upper(btrim(code)) AND code ~ '^[A-Z0-9_-]{1,50}$'),
 CHECK (discount_type <> 'percentage' OR discount_value <= 100),
 CHECK (applies_to_all OR cardinality(product_ids) > 0)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.discount_codes TO authenticated;
GRANT ALL ON public.discount_codes TO service_role;
ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage discount codes" ON public.discount_codes FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
ALTER TABLE public.orders ADD COLUMN discount_code text, ADD COLUMN discount_amount numeric NOT NULL DEFAULT 0, ADD COLUMN checkout_finalized boolean NOT NULL DEFAULT false;

CREATE FUNCTION public.discount_quote(_code text, _items jsonb, _payment_method_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE d public.discount_codes%ROWTYPE; item jsonb; p public.products%ROWTYPE; q integer; sub numeric := 0; eligible numeric := 0; amount numeric := 0; rate numeric := 0;
BEGIN
 IF jsonb_typeof(_items) IS DISTINCT FROM 'array' OR jsonb_array_length(_items) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_cart'; END IF;
 IF nullif(btrim(_code),'') IS NOT NULL THEN
  SELECT * INTO d FROM public.discount_codes WHERE code=upper(btrim(_code));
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

CREATE FUNCTION public.submit_checkout(_order_id uuid, _items jsonb, _payment_method_id uuid, _customer_name text, _customer_phone text, _customer_email text, _payment_proof_url text, _customer_ip text, _discount_code text, _expected_total numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE quote jsonb; method public.payment_methods%ROWTYPE; item jsonb;
BEGIN
 IF length(btrim(_customer_name)) < 2 OR length(regexp_replace(_customer_phone,'[^0-9]','','g')) < 7 OR nullif(btrim(_payment_proof_url),'') IS NULL THEN RAISE EXCEPTION 'invalid_customer'; END IF;
 IF public.is_blocked(_customer_ip,_customer_phone,_customer_email) THEN RAISE EXCEPTION 'order_rejected'; END IF;
 IF nullif(btrim(_discount_code),'') IS NOT NULL THEN
  PERFORM id FROM public.discount_codes WHERE code=upper(btrim(_discount_code)) FOR UPDATE;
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

CREATE FUNCTION public.guard_order_discount() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF current_user <> pg_get_userbyid((SELECT proowner FROM pg_proc WHERE oid='public.submit_checkout(uuid,jsonb,uuid,text,text,text,text,text,text,numeric)'::regprocedure)) AND current_user <> 'service_role' THEN
  IF TG_OP='INSERT' THEN
   IF NEW.discount_code IS NOT NULL OR NEW.discount_amount<>0 OR NEW.checkout_finalized THEN RAISE EXCEPTION 'discount_write_forbidden'; END IF;
  ELSE
   IF NEW.discount_code IS DISTINCT FROM OLD.discount_code OR NEW.discount_amount IS DISTINCT FROM OLD.discount_amount OR NEW.checkout_finalized IS DISTINCT FROM OLD.checkout_finalized THEN RAISE EXCEPTION 'discount_write_forbidden'; END IF;
  END IF;
 END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER guard_order_discount BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.guard_order_discount();
CREATE OR REPLACE FUNCTION public.can_add_order_items(_order_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.orders o WHERE o.id=_order_id AND o.status='pending' AND NOT o.checkout_finalized AND o.created_at > now()-interval '30 minutes' AND (o.user_id IS NULL OR o.user_id=auth.uid()));
$$;
CREATE FUNCTION public.guard_finalized_order_items() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM id FROM public.orders WHERE id=NEW.order_id AND NOT checkout_finalized FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'order_already_finalized'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER guard_finalized_order_items BEFORE INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.guard_finalized_order_items();
CREATE OR REPLACE FUNCTION public.orders_recompute_total() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE sub numeric:=0; rate numeric:=0;
BEGIN
 SELECT coalesce(sum(quantity*unit_price),0) INTO sub FROM public.order_items WHERE order_id=NEW.order_id;
 SELECT coalesce(pm.tax,0) INTO rate FROM public.orders o LEFT JOIN public.payment_methods pm ON pm.name=o.payment_method_name WHERE o.id=NEW.order_id LIMIT 1;
 UPDATE public.orders SET total=round(greatest(0,sub-discount_amount)*(1+coalesce(rate,0))) WHERE id=NEW.order_id;
 RETURN NULL;
END; $$;
CREATE FUNCTION public.admin_list_orders_discounts(_code text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.admin_check_code(_code);
 RETURN coalesce((SELECT jsonb_agg(to_jsonb(a)||jsonb_build_object('discount_code',o.discount_code,'discount_amount',o.discount_amount) ORDER BY a.created_at DESC) FROM public.admin_list_orders(_code) a JOIN public.orders o ON o.id=a.id),'[]'::jsonb);
END; $$;
REVOKE ALL ON FUNCTION public.admin_list_orders_discounts(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_list_orders_discounts(text) TO authenticated,service_role;