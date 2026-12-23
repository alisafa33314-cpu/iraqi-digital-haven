<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture rules

- Order rejection controls share tested status eligibility and optional-reason normalization — why: pending and processing actions must behave consistently without requiring a reason.

- Delivery emails use the stored structured accounts in both automatic and manual send paths, with plain-text fallback for legacy deliveries — why: individual credentials stay readable without guessing how customer-provided free text is formatted.

- Language: non-persisted Zustand store, reset to Arabic on each opening — why: instant globe switch.

- Vercel public backend settings are declared in vercel.json for build and runtime, but the Vercel project's own dashboard environment variables win at build time — keep both pointing at the same store backend and never mix a URL from one project with a key from another; deployment environment variables also take precedence over managed .env defaults in vite.config.ts. Custom clients resolve their URL and public key from environment together, never hardcoded old-project fallbacks — why: external deployments must not mix backend identities with Lovable Cloud.
- Vercel privileged server operations require a server-only service-role credential belonging to the external project; never reuse the managed Cloud credential or expose it through VITE variables — why: public connection settings do not migrate privileged access.
- Customer auth uses the Lovable managed Google OAuth flow (`lovable.auth.signInWithOAuth`) on Lovable-hosted origins; only on the externally hosted custom domain (Vercel, no /~oauth broker) `signInWithGoogle` falls back to native `supabase.auth.signInWithOAuth` — why: the broker path does not exist off Lovable hosting.
- Session state lives in the `useSession` zustand store (`src/lib/auth.ts`); its `init()` registers the single app-wide `onAuthStateChange` subscriber and is called once from `src/routes/__root.tsx`. Do not add competing auth listeners.
- Checkout calls `submit_checkout_v2`, which wraps the atomic `submit_checkout` RPC (keep that signature: `guard_order_discount` references it) and stores a hashed per-order guest key; ownership comes from `auth.uid()`, prices are validated and discount rows locked before a use is consumed — why: discounts, ownership and usage limits must not trust the browser or partial writes.
- Order access outside admin goes only through `caller_can_access_order` (signed-in owner, matching guest key from the `useMyOrderIds` store, or key-less legacy guest order by id); `get_orders_by_ids`, `claim_my_orders` and `submit_review` all pass the stored keys, and no public table or RPC may expose order ids (`reviews.source_order_id` is private) — why: an order id alone must not unlock customer details or delivered accounts.
- Stock delivery (`auto_deliver_order`) is internal; only `admin_deliver_from_stock` calls it — why: payment proofs are unverified uploads.
- Payment proofs are stored as private storage paths, never client-signed URLs; admin UI and server routes sign short-lived links and never log them.
- `/api/public/new-order-*` routes require the `X-Notify-Key` header checked by `isTrustedNotifyCaller` against `public.internal_keys` (sent by the `notify_new_order` trigger) — why: public routes must verify their caller.
- Discount administration uses role-scoped table access; public checkout can only quote a named code and redeem it through atomic order creation — why: guests must never list codes or directly increment usage. Shared discount state carries an applied code between cart and checkout, which revalidates on cart or payment changes.
- Admin customer listing goes through the `admin_list_customers` / `admin_count_customers` RPCs — why: admins read all profiles without widening profile RLS.
- Stock entries are structured (`product_stock.email/password/profile` via `admin_add_stock_account`); `auto_deliver_order` uses them oldest-first and writes `orders.delivered_accounts` (copyable rows on /orders) plus plain-text `subscription_info` for emails; manual completion writes the same shape via `admin_complete_order_account` — why: customers copy fields separately while emails and legacy free text keep working.
- Card sales counts come only from the public `product_sales_counts` function (aggregates of completed orders) — why: order rows stay private.
- A page with its own fixed bottom bar passes `tabBar={false}` to `Layout` — why: bars would overlap.
- Web push is standard Web Push (no Firebase): `public/push-sw.js` is messaging-only (no fetch handler or caching), registered only when a visitor enables notifications; installability is manifest-only — why: app-shell workers serve stale previews.
- Push needs no privileged server credential: visitors register through the public `register_push_subscription` / `push_public_key` database functions (browser push-service hosts only), and admin sending reads keys and devices through admin-checked functions (`admin_push_material`, `admin_push_stats`, `admin_push_remove`) with the caller's own token via `callerClient` — why: the externally hosted store has no working service-role credential, so server-admin access failed there.
- The admin push server function takes the caller's access token explicitly; the `notifications` table is role-scoped (public reads `sent` rows only) — why: the admin session lives in the custom `cloud` client on Vercel, not the generated one.
- New-order alerts: `/api/public/new-order-push` (`X-Notify-Key`) sends only to `is_admin` devices of current admins (`admin_register_order_push`); never written to `notifications` — why: admins only.
- Customer order-stage alerts: `trg_order_status_push` → `/api/public/order-status-push` (`X-Notify-Key`) sends only to `order_push_devices` (linked via `link_push_orders`, plus the owner account) — why: owner only.
- Root `PullToRefresh` owns refresh; native overscroll off — why: no double reloads.
- Theme defaults mirror saved colours; a head script restores them before paint — why: no flash.
- Customers read coupons only via `my_coupons()`; admins send with `admin_send_coupon` — why: codes stay unlisted.
- Balance: expiring `wallet_lots` via checked RPCs; code duration starts at creation or redemption, enforced by `wallet_code_expiry`; cancelling refunds once — why: no browser trust.
- Notify routes (`/api/public/new-order-*`, `order-status-*`) verify the trigger via `checkNotifyCaller`: preferred proof is the `notify_validate_key` RPC checking X-Notify-Key against `internal_keys` inside the DB (called with the public key; downstream order/email/push/config data then comes from the `notify_*` RPCs in migration `20261223160000_notify_key_rpcs.sql`, so no service credential is needed on the external host — the store DB is Lovable-managed and its service_role key is not readable by the owner), falling back to the older service-key/Bearer checks trying the VITE_ backend URL before `SUPABASE_URL`. Routes forward to the legacy Lovable deployment with an `X-Notify-Auth` reason header whenever local auth or any local downstream step fails — why: the external host's service credential has repeatedly failed, and notifications must never break while the luxury email path is proven. Payment-proof signed links still need the service credential, so the RPC path omits them (proof stays in the admin panel).
- Back-in-stock («أعلمني عند التوفر») requests live in `stock_notify_requests` with no public read; anon writes only via `request_stock_notify` (validates email/phone, product must be unavailable), a products trigger pokes `/api/public/restock-notify` when a product becomes available, and the route claims requests deduplicated (`notify_claim_restock`, releasing enqueue failures) before sending the luxury `back-in-stock` email — why: customer emails/phones must never be listable, and nobody gets the same restock email twice.
- Renewal reminders run daily via pg_cron → `/api/public/renewal-reminders`; expiry is derived (completed order `updated_at` as approximate delivery + duration parsed from product name/variant label, unknown duration never reminded) because orders has no delivered_at/expiry columns, and `renewal_reminders_sent` (one row per order item) is claimed before enqueue — why: one reminder per subscription, never a guessed expiry.
