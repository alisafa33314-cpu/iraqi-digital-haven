CREATE OR REPLACE FUNCTION public.submit_checkout(_order_id uuid, _items jsonb, _payment_method_id uuid, _customer_name text, _customer_phone text, _customer_email text, _payment_proof_url text, _customer_ip text, _discount_code text, _expected_total numeric) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE quote jsonb; method public.payment_methods%ROWTYPE; item jsonb;
BEGIN
 IF length(btrim(_customer_name)) < 2 OR length(regexp_replace(_customer_phone,'[^0-9]','','g')) < 7 OR nullif(btrim(_payment_proof_url),'') IS NULL THEN RAISE EXCEPTION 'invalid_customer'; END IF;
 IF public.my_checkout_blocked('{}','{}',_customer_ip) OR public.is_blocked(_customer_ip,_customer_phone,_customer_email) THEN RAISE EXCEPTION 'order_rejected'; END IF;
 IF nullif(public.normalize_discount_code(_discount_code),'') IS NOT NULL THEN
  PERFORM id FROM public.discount_codes WHERE code=public.normalize_discount_code(_discount_code) FOR UPDATE;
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
 UPDATE public.orders SET discount_code=quote->>'code',discount_amount=(quote->>'discount_amount')::numeric,total=(quote->>'total')::numeric,checkout_finalized=true WHERE id=_order_id;
 IF quote->>'code' IS NOT NULL THEN UPDATE public.discount_codes SET used_count=used_count+1 WHERE code=quote->>'code'; END IF;
 RETURN _order_id;
END; $$;