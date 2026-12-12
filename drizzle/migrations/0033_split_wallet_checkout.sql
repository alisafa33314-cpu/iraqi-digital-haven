CREATE FUNCTION public.submit_checkout_wallet_split(_order_id uuid, _items jsonb, _payment_method_id uuid, _customer_name text, _customer_phone text, _customer_email text, _payment_proof_url text, _customer_ip text, _discount_code text, _expected_total numeric, _guest_token text, _expected_wallet_amount numeric)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE uid uuid := auth.uid(); applied numeric; used jsonb; method_name text;
BEGIN
 IF uid IS NULL THEN RAISE EXCEPTION 'not_authenticated'; END IF;
 IF _expected_total IS NULL OR _expected_total < 0 OR _expected_wallet_amount IS NULL OR _expected_wallet_amount <= 0 OR _expected_wallet_amount >= _expected_total THEN RAISE EXCEPTION 'wallet_invalid_amount'; END IF;
 PERFORM id FROM public.wallet_lots WHERE user_id=uid ORDER BY id FOR UPDATE;
 applied := least(public.wallet_balance(uid), _expected_total);
 IF applied <> _expected_wallet_amount THEN RAISE EXCEPTION 'wallet_balance_changed'; END IF;
 -- The existing atomic checkout validates the price, discount, proof, ownership and block rules.
 PERFORM public.submit_checkout_v2(_order_id,_items,_payment_method_id,_customer_name,_customer_phone,_customer_email,_payment_proof_url,_customer_ip,_discount_code,_expected_total,_guest_token);
 used := public.wallet_take(uid, applied);
 SELECT name INTO method_name FROM public.payment_methods WHERE id=_payment_method_id;
 UPDATE public.orders SET payment_method_name='رصيد الحساب: '||applied||' د.ع + '||method_name||': '||(_expected_total-applied)||' د.ع', delivery_info='المدفوع من الرصيد: '||applied||' د.ع — المتبقي عبر '||method_name||': '||(_expected_total-applied)||' د.ع' WHERE id=_order_id;
 INSERT INTO public.wallet_transactions(user_id,amount,kind,order_id,lots) VALUES(uid,-applied,'purchase',_order_id,used);
 RETURN _order_id;
END; $$;
REVOKE EXECUTE ON FUNCTION public.submit_checkout_wallet_split(uuid,jsonb,uuid,text,text,text,text,text,text,numeric,text,numeric) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.submit_checkout_wallet_split(uuid,jsonb,uuid,text,text,text,text,text,text,numeric,text,numeric) TO authenticated,service_role;