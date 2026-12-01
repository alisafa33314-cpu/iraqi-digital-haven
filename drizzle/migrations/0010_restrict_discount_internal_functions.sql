REVOKE ALL ON FUNCTION public.admin_list_orders_discounts(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_list_orders_discounts(text) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.guard_order_discount() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_finalized_order_items() FROM PUBLIC, anon, authenticated;