ALTER TABLE public.discount_codes DROP CONSTRAINT discount_codes_code_check;
ALTER TABLE public.discount_codes ADD CONSTRAINT discount_codes_code_check CHECK (
  code = upper(btrim(code))
  AND code ~ '^[A-Za-z0-9؀-ۿ][A-Za-z0-9؀-ۿ_ -]{0,49}$'
  AND code !~ '  '
);
