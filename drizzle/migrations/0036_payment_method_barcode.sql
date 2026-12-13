ALTER TABLE public.payment_methods ADD COLUMN barcode_url text;
CREATE FUNCTION public.admin_upsert_payment_method_v2(_code text, _id uuid, _name text, _account_number text, _note text, _image_url text, _tax numeric, _sort_order integer, _is_active boolean, _barcode_url text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO public, extensions AS $$
DECLARE saved_id uuid;
BEGIN
 saved_id := public.admin_upsert_payment_method(_code,_id,_name,_account_number,_note,_image_url,_tax,_sort_order,_is_active);
 UPDATE public.payment_methods SET barcode_url=nullif(trim(_barcode_url),'') WHERE id=saved_id;
 RETURN saved_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_upsert_payment_method_v2(text,uuid,text,text,text,text,numeric,integer,boolean,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_payment_method_v2(text,uuid,text,text,text,text,numeric,integer,boolean,text) TO authenticated;