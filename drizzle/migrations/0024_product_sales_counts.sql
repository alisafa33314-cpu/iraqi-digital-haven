CREATE OR REPLACE FUNCTION public.product_sales_counts()
RETURNS TABLE(product_id uuid, sold bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT oi.product_id, SUM(oi.quantity)::bigint
  FROM public.order_items oi
  JOIN public.orders o ON o.id = oi.order_id
  WHERE o.status = 'completed' AND oi.product_id IS NOT NULL
  GROUP BY oi.product_id
$$;
REVOKE ALL ON FUNCTION public.product_sales_counts() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.product_sales_counts() TO anon, authenticated, service_role;