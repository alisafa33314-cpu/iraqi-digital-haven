REVOKE ALL ON TABLE public.discount_codes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.discount_codes TO authenticated;
GRANT ALL ON TABLE public.discount_codes TO service_role;