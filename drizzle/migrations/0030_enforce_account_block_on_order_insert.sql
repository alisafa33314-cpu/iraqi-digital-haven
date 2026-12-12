CREATE OR REPLACE FUNCTION public.orders_block_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public AS $$
BEGIN
 IF public.is_blocked(NEW.customer_ip,NEW.customer_phone,NEW.customer_email) OR (TG_OP='INSERT' AND auth.uid() IS NOT NULL AND public.my_checkout_blocked('{}','{}','')) THEN RAISE EXCEPTION 'order_rejected'; END IF;
 RETURN NEW;
END; $$;