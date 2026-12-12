CREATE OR REPLACE FUNCTION public.my_checkout_blocked(_ids uuid[] DEFAULT '{}', _tokens text[] DEFAULT '{}', _ip text DEFAULT '') RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.profiles%ROWTYPE; account_email text;
BEGIN
 IF cardinality(_ids) > 100 OR cardinality(_tokens) > 100 OR length(_ip) > 100 THEN RAISE EXCEPTION 'invalid_checkout_check'; END IF;
 IF public.is_blocked(_ip,'','') THEN RETURN true; END IF;
 IF auth.uid() IS NOT NULL THEN
   SELECT * INTO p FROM public.profiles WHERE id=auth.uid();
   SELECT email INTO account_email FROM auth.users WHERE id=auth.uid();
   IF public.is_blocked('',p.phone,account_email) THEN RETURN true; END IF;
 END IF;
 RETURN EXISTS(SELECT 1 FROM public.orders o WHERE
  ((auth.uid() IS NOT NULL AND o.user_id=auth.uid()) OR EXISTS (
    SELECT 1 FROM unnest(_ids,_tokens) AS k(id,token) WHERE k.id=o.id AND length(k.token) BETWEEN 32 AND 200 AND o.guest_token_hash=public.order_guest_hash(k.token)
  )) AND public.is_blocked('',o.customer_phone,o.customer_email));
END; $$;
REVOKE ALL ON FUNCTION public.my_checkout_blocked(uuid[],text[],text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.my_checkout_blocked(uuid[],text[],text) TO anon,authenticated;
COMMENT ON FUNCTION public.my_checkout_blocked(uuid[],text[],text) IS 'Checkout eligibility only; contacts come exclusively from the caller profile or proven owned orders. Never exposes block entries.';