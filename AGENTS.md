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

- Language selection uses a shared hydrated Zustand store and bundled translation dictionary; components subscribe before rendering translated copy, while stored business records and customer inputs remain unchanged — why: switching must be immediate without mutating purchases or requiring external translation services.

- Vercel public backend settings are declared in vercel.json for build and runtime, but the Vercel project's own dashboard environment variables win at build time — keep both pointing at the same store backend and never mix a URL from one project with a key from another; deployment environment variables also take precedence over managed .env defaults in vite.config.ts. Custom clients resolve their URL and public key from environment together, never hardcoded old-project fallbacks — why: external deployments must not mix backend identities with Lovable Cloud.
- Vercel privileged server operations require a server-only service-role credential belonging to the external project; never reuse the managed Cloud credential or expose it through VITE variables — why: public connection settings do not migrate privileged access.
- Customer auth uses the Lovable managed Google OAuth flow (`lovable.auth.signInWithOAuth`) on Lovable-hosted origins; only on the externally hosted custom domain (Vercel, no /~oauth broker) `signInWithGoogle` falls back to native `supabase.auth.signInWithOAuth` — why: the broker path does not exist off Lovable hosting.
- Session state lives in the `useSession` zustand store (`src/lib/auth.ts`); its `init()` registers the single app-wide `onAuthStateChange` subscriber and is called once from `src/routes/__root.tsx`. Do not add competing auth listeners.
- Checkout uses the atomic `submit_checkout` database RPC, derives ownership from `auth.uid()`, validates current prices and locks discount rows before consuming a use; direct writes cannot set discount snapshots or append to finalized orders — why: discounts, ownership and usage limits must not trust the browser or partial writes. The orders page merges account orders with localStorage order ids.
- Discount administration uses role-scoped table access; public checkout can only quote a named code and redeem it through atomic order creation — why: guests must never list codes or directly increment usage. Shared discount state carries an applied code between cart and checkout, which revalidates on cart or payment changes.
- Admin customer listing goes through the `admin_list_customers` / `admin_count_customers` SECURITY DEFINER RPCs (same `_code` + `has_role` pattern as the other admin functions) so admins can read all profiles without widening profile RLS.
