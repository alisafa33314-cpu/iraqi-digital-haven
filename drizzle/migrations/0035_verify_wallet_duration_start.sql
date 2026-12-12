DO $$
DECLARE r record; result jsonb; test_uid uuid := gen_random_uuid(); _test_code_id uuid; test_code text; caught boolean;
BEGIN
 FOR r IN SELECT * FROM (VALUES
 ('2026-12-01Z'::timestamptz,'2026-12-10Z'::timestamptz,30,'creation','2026-12-31Z'::timestamptz),
 ('2026-12-01Z'::timestamptz,'2026-12-10Z'::timestamptz,30,'redemption','2027-01-09Z'::timestamptz),
 ('2026-12-01Z'::timestamptz,NULL::timestamptz,30,'creation','2026-12-31Z'::timestamptz),
 ('2026-12-01Z'::timestamptz,NULL::timestamptz,30,'redemption',NULL::timestamptz),
 ('2026-12-01Z'::timestamptz,'2026-12-10Z'::timestamptz,NULL::integer,'creation',NULL::timestamptz),
 ('2026-12-01Z'::timestamptz,'2026-12-10Z'::timestamptz,NULL::integer,'redemption',NULL::timestamptz)
 ) AS v(created_at,redeemed_at,days,starts,expected) LOOP
 IF public.wallet_code_expiry(r.created_at,r.redeemed_at,r.days,r.starts) IS DISTINCT FROM r.expected THEN RAISE EXCEPTION 'wallet_expiry_test_failed'; END IF;
 END LOOP;
 BEGIN
 PERFORM set_config('request.jwt.claim.sub',test_uid::text,true);
 PERFORM set_config('request.jwt.claims',jsonb_build_object('sub',test_uid,'role','authenticated')::text,true);
 test_code := 'TEST-'||upper(gen_random_uuid()::text);
 INSERT INTO public.wallet_codes(code,amount,valid_days,duration_start,created_at) VALUES(test_code,1000,30,'creation',now()-interval '10 days') RETURNING id INTO _test_code_id;
 result := public.redeem_wallet_code(test_code);
 IF (result->>'expires_at')::timestamptz <> now()+interval '20 days' OR (result->>'balance')::numeric <> 1000 THEN RAISE EXCEPTION 'creation_redemption_test_failed'; END IF;
 caught := false;
 BEGIN PERFORM public.redeem_wallet_code(test_code); EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'wallet_code_used' THEN RAISE; END IF; caught := true; END;
 IF NOT caught THEN RAISE EXCEPTION 'used_code_test_failed'; END IF;
 test_code := 'TEST-'||upper(gen_random_uuid()::text);
 INSERT INTO public.wallet_codes(code,amount,valid_days,duration_start,created_at) VALUES(test_code,1000,30,'redemption',now()-interval '40 days');
 result := public.redeem_wallet_code(test_code);
 IF (result->>'expires_at')::timestamptz <> now()+interval '30 days' THEN RAISE EXCEPTION 'redemption_duration_test_failed'; END IF;
 test_code := 'TEST-'||upper(gen_random_uuid()::text);
 INSERT INTO public.wallet_codes(code,amount,valid_days,duration_start,created_at) VALUES(test_code,1000,30,'creation',now()-interval '30 days') RETURNING id INTO _test_code_id;
 caught := false;
 BEGIN PERFORM public.redeem_wallet_code(test_code); EXCEPTION WHEN OTHERS THEN IF SQLERRM <> 'wallet_code_expired' THEN RAISE; END IF; caught := true; END;
 IF NOT caught OR EXISTS(SELECT 1 FROM public.wallet_codes WHERE id=_test_code_id AND redeemed_at IS NOT NULL) OR EXISTS(SELECT 1 FROM public.wallet_lots WHERE code_id=_test_code_id) THEN RAISE EXCEPTION 'expired_code_test_failed'; END IF;
 RAISE EXCEPTION USING ERRCODE='ZX001', MESSAGE='rollback_wallet_tests';
 EXCEPTION WHEN SQLSTATE 'ZX001' THEN NULL;
 END;
END; $$;