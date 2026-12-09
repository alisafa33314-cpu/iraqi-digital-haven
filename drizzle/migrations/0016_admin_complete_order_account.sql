CREATE OR REPLACE FUNCTION public.admin_complete_order_account(
  _code text, _order_id uuid, _email text, _password text, _profile text, _image_urls text[]
) RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  e text := nullif(btrim(coalesce(_email,'')), '');
  p text := nullif(btrim(coalesce(_password,'')), '');
  f text := nullif(btrim(coalesce(_profile,'')), '');
  pname text;
  accounts jsonb := '[]'::jsonb;
  info text := '';
BEGIN
  PERFORM public.admin_check_code(_code);
  IF e IS NULL AND p IS NULL AND f IS NULL AND coalesce(array_length(_image_urls,1),0) = 0 THEN
    RAISE EXCEPTION 'empty_account';
  END IF;
  IF e IS NOT NULL OR p IS NOT NULL OR f IS NOT NULL THEN
    SELECT string_agg(DISTINCT oi.product_name, ' + ') INTO pname
      FROM public.order_items oi WHERE oi.order_id = _order_id;
    accounts := jsonb_build_array(jsonb_build_object(
      'product_name', pname, 'email', e, 'password', p, 'profile', f, 'details', NULL));
    info := concat_ws(E'\n',
      'الإيميل: ' || e,
      'كلمة المرور: ' || p,
      'البروفايل: ' || f);
  END IF;
  UPDATE public.orders
    SET status = 'completed',
        subscription_info = info,
        delivered_accounts = accounts,
        subscription_image_urls = coalesce(_image_urls,'{}'),
        subscription_image_url = CASE WHEN array_length(_image_urls,1) > 0 THEN _image_urls[1] ELSE NULL END,
        updated_at = now()
    WHERE id = _order_id;
END; $function$;

REVOKE EXECUTE ON FUNCTION public.admin_complete_order_account(text, uuid, text, text, text, text[]) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.admin_complete_order_account(text, uuid, text, text, text, text[]) TO authenticated, service_role;