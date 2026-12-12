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

- Language selection uses a shared hydrated Zustand store and bundled translation dictionary; components subscribe before rendering translated copy, while stored business records and customer inputs remain unchanged — why: switching must be immediate without mutating purchases or requiring external translation services.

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
- Admin customer listing goes through the `admin_list_customers` / `admin_count_customers` SECURITY DEFINER RPCs (same `_code` + `has_role` pattern as the other admin functions) so admins can read all profiles without widening profile RLS.
- Stock entries are structured (`product_stock.email/password/profile`, added via `admin_add_stock_account`, listed via `admin_list_stock_v2`); `auto_deliver_order` consumes them oldest-first and writes both `orders.delivered_accounts` (jsonb, rendered as copyable rows on /orders through `get_orders_by_ids`) and the plain-text `subscription_info` used by emails — why: customers copy each field separately while emails and legacy free-text deliveries keep working. Manual completion writes the same `delivered_accounts` shape through `admin_complete_order_account`; free text stays on `admin_complete_order_v2` / `admin_add_stock`.
- Web push uses the standard Web Push protocol (no Firebase): `public/push-sw.js` is a messaging-only worker with no fetch handler or caching, registered only when a visitor enables notifications; installability is manifest-only (`public/manifest.webmanifest`) — why: an app-shell service worker would serve stale pages in previews.
- Push needs no privileged server credential: visitors register through the public `register_push_subscription` / `push_public_key` database functions (browser push-service hosts only), and admin sending reads keys and devices through admin-checked functions (`admin_push_material`, `admin_push_stats`, `admin_push_remove`) with the caller's own token via `callerClient` — why: the externally hosted store has no working service-role credential, so server-admin access failed there.
- The admin push server function takes the caller's access token explicitly; the `notifications` table is role-scoped (public reads `sent` rows only) — why: the admin session lives in the custom `cloud` client on Vercel, not the generated one.
- New-order alerts: `/api/public/new-order-push` (trigger + `X-Notify-Key`) sends only to `is_admin` devices of current admins (`adminOrderRecipients`), marked via `admin_register_order_push`; never written to `notifications` — why: admins only, not the customers' bell.
- Customer order-stage alerts: the `trg_order_status_push` trigger posts to `/api/public/order-status-push` (`X-Notify-Key`), which sends only to `order_push_devices` (devices linked through `link_push_orders`, gated by `caller_can_access_order`, plus the owning account's devices); texts live in `src/lib/order-status-push.ts` and are never written to `notifications` — why: an order's alerts must reach its owner only.
