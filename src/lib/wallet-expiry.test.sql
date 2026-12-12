-- Read-only regression checks for the actual database calculation.
WITH cases(label, created_at, redeemed_at, days, starts, expected) AS (
 VALUES
 ('creation keeps original deadline', '2026-12-01T00:00:00Z'::timestamptz, '2026-12-10T00:00:00Z'::timestamptz, 30, 'creation', '2026-12-31T00:00:00Z'::timestamptz),
 ('redemption grants full duration', '2026-12-01T00:00:00Z'::timestamptz, '2026-12-10T00:00:00Z'::timestamptz, 30, 'redemption', '2027-01-09T00:00:00Z'::timestamptz),
 ('unused creation has deadline', '2026-12-01T00:00:00Z'::timestamptz, NULL::timestamptz, 30, 'creation', '2026-12-31T00:00:00Z'::timestamptz),
 ('unused redemption has no deadline yet', '2026-12-01T00:00:00Z'::timestamptz, NULL::timestamptz, 30, 'redemption', NULL::timestamptz),
 ('creation without duration never expires', '2026-12-01T00:00:00Z'::timestamptz, '2026-12-10T00:00:00Z'::timestamptz, NULL::integer, 'creation', NULL::timestamptz),
 ('redemption without duration never expires', '2026-12-01T00:00:00Z'::timestamptz, '2026-12-10T00:00:00Z'::timestamptz, NULL::integer, 'redemption', NULL::timestamptz)
)
SELECT label, public.wallet_code_expiry(created_at, redeemed_at, days, starts) IS NOT DISTINCT FROM expected AS passed FROM cases;