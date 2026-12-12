CREATE OR REPLACE FUNCTION public.submit_checkout_v2(_order_id uuid, _items jsonb, _payment_method_id uuid, _customer_name text, _customer_phone text, _customer_email text, _payment_proof_url text, _customer_ip text, _discount_code text, _expected_total numeric, _guest_token text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
DECLARE _id uuid;
BEGIN
 IF public.my_checkout_blocked('{}','{}',_customer_ip) THEN RAISE EXCEPTION 'order_rejected'; END IF;
 IF _guest_token IS NULL OR length(_guest_token) NOT BETWEEN 32 AND 200 THEN RAISE EXCEPTION 'invalid_guest_token'; END IF;
 IF EXISTS (SELECT 1 FROM public.orders WHERE id = _order_id) THEN RAISE EXCEPTION 'order_exists'; END IF;
 _id := public.submit_checkout(_order_id,_items,_payment_method_id,_customer_name,_customer_phone,_customer_email,_payment_proof_url,_customer_ip,_discount_code,_expected_total);
 UPDATE public.orders SET guest_token_hash=public.order_guest_hash(_guest_token) WHERE id=_id AND guest_token_hash IS NULL;
 RETURN _id;
END; $$;