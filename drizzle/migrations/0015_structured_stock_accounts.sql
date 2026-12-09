ALTER TABLE public.product_stock ADD COLUMN IF NOT EXISTS email text, ADD COLUMN IF NOT EXISTS password text, ADD COLUMN IF NOT EXISTS profile text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivered_accounts jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.admin_add_stock_account(_code text, _product_id uuid, _email text, _password text, _profile text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  e text := nullif(btrim(coalesce(_email,'')), '');
  p text := nullif(btrim(coalesce(_password,'')), '');
  f text := nullif(btrim(coalesce(_profile,'')), '');
  new_id uuid;
BEGIN
  PERFORM public.admin_check_code(_code);
  IF e IS NULL AND p IS NULL AND f IS NULL THEN
    RAISE EXCEPTION 'empty_account';
  END IF;
  INSERT INTO public.product_stock (product_id, account_details, email, password, profile)
  VALUES (_product_id, concat_ws(' | ', e, p, f), e, p, f)
  RETURNING id INTO new_id;
  RETURN new_id;
END; $function$;
REVOKE ALL ON FUNCTION public.admin_add_stock_account(text, uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_add_stock_account(text, uuid, text, text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.admin_list_stock_v2(_code text, _product_id uuid)
RETURNS TABLE(id uuid, account_details text, email text, password text, profile text, is_used boolean, created_at timestamp with time zone)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
BEGIN
  PERFORM public.admin_check_code(_code);
  RETURN QUERY
    SELECT ps.id, ps.account_details, ps.email, ps.password, ps.profile, ps.is_used, ps.created_at
    FROM public.product_stock ps
    WHERE ps.product_id = _product_id
    ORDER BY ps.is_used, ps.created_at;
END; $function$;
REVOKE ALL ON FUNCTION public.admin_list_stock_v2(text, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_stock_v2(text, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.auto_deliver_order(_order_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  it record;
  s record;
  ids uuid[];
  details text := '';
  accounts jsonb := '[]'::jsonb;
  claimed uuid[] := '{}';
  ord record;
  structured boolean;
BEGIN
  SELECT * INTO ord FROM public.orders WHERE id = _order_id FOR UPDATE;
  IF ord IS NULL OR ord.status NOT IN ('pending', 'processing') THEN RETURN false; END IF;

  FOR it IN SELECT product_id, product_name, sum(quantity)::int AS qty
            FROM public.order_items WHERE order_id = _order_id
            GROUP BY product_id, product_name LOOP
    IF it.product_id IS NULL THEN RETURN false; END IF;

    SELECT array_agg(x.id) INTO ids FROM (
      SELECT ps.id FROM public.product_stock ps
      WHERE ps.product_id = it.product_id AND ps.is_used = false
      ORDER BY ps.created_at
      LIMIT it.qty
      FOR UPDATE SKIP LOCKED
    ) x;

    IF ids IS NULL OR array_length(ids,1) < it.qty THEN RETURN false; END IF;

    claimed := claimed || ids;
    details := details || it.product_name || E':\n';

    FOR s IN SELECT ps.* FROM public.product_stock ps WHERE ps.id = ANY(ids) ORDER BY ps.created_at LOOP
      structured := s.email IS NOT NULL OR s.password IS NOT NULL OR s.profile IS NOT NULL;
      accounts := accounts || jsonb_build_array(jsonb_build_object(
        'product_name', it.product_name,
        'email', s.email,
        'password', s.password,
        'profile', s.profile,
        'details', CASE WHEN structured THEN NULL ELSE s.account_details END
      ));
      IF structured THEN
        details := details || concat_ws(E'\n',
          'الإيميل: ' || s.email,
          'كلمة المرور: ' || s.password,
          'البروفايل: ' || s.profile) || E'\n\n';
      ELSE
        details := details || s.account_details || E'\n\n';
      END IF;
    END LOOP;
  END LOOP;

  IF array_length(claimed,1) IS NULL THEN RETURN false; END IF;

  UPDATE public.product_stock
    SET is_used = true, order_id = _order_id, used_at = now()
    WHERE id = ANY(claimed);

  UPDATE public.orders
    SET status = 'completed', account_details = btrim(details),
        subscription_info = btrim(details), delivered_accounts = accounts, updated_at = now()
    WHERE id = _order_id;

  RETURN true;
END; $function$;

DROP FUNCTION public.get_orders_by_ids(uuid[], text[]);
CREATE FUNCTION public.get_orders_by_ids(_ids uuid[], _tokens text[] DEFAULT NULL::text[])
RETURNS TABLE(id uuid, customer_name text, customer_phone text, customer_email text, total numeric, status order_status, subscription_info text, subscription_image_url text, subscription_image_urls text[], rejection_reason text, created_at timestamp with time zone, items jsonb, reviewed boolean, delivered_accounts jsonb)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT o.id, o.customer_name, o.customer_phone, o.customer_email,
    o.total, o.status, o.subscription_info, o.subscription_image_url, o.subscription_image_urls,
    o.rejection_reason, o.created_at,
    COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'product_name', oi.product_name, 'quantity', oi.quantity, 'unit_price', oi.unit_price
    )) FROM public.order_items oi WHERE oi.order_id = o.id), '[]'::jsonb) AS items,
    EXISTS (SELECT 1 FROM public.reviews r WHERE r.source_order_id = o.id) AS reviewed,
    o.delivered_accounts
  FROM public.orders o
  WHERE o.id = ANY(_ids) AND public.caller_can_access_order(o.id, _tokens)
  ORDER BY o.created_at DESC;
$function$;
REVOKE ALL ON FUNCTION public.get_orders_by_ids(uuid[], text[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_orders_by_ids(uuid[], text[]) TO anon, authenticated, service_role;