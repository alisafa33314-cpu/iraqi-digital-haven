// Verifies that a notification request really comes from the store database.
// The database trigger sends a private key (public.internal_keys) in
// X-Notify-Key; the delivered-order trigger instead sends the service-role
// key as a Bearer token. Either proof is accepted:
//  - X-Notify-Key matches internal_keys.order_notify (read with the
//    server service-role credential), or
//  - the Bearer token itself can read internal_keys (only service_role can;
//    anon is denied), proving it is the real service-role key.
// Candidate backend URLs are tried in order, VITE_ first: the storefront
// proves that URL is the live project, while a stale dashboard SUPABASE_URL
// would make a correct service key look invalid.
//
// Preferred proof (2026-12-23): the notify_validate_key RPC checks
// X-Notify-Key against internal_keys inside the database, called with the
// public key. The store DB is Lovable-managed and the owner cannot read its
// service_role key, so Vercel has no working service credential; the RPC
// path needs none. When it succeeds the caller gets the notify key back so
// downstream data also comes from notify_* RPCs. If the RPC is unavailable
// (migration not applied yet) the older service-key checks below still run.

function candidateUrls(): string[] {
  const urls = [process.env.VITE_SUPABASE_URL, process.env.SUPABASE_URL]
    .map((u) => (u || "").trim().replace(/\/+$/, ""))
    .filter(Boolean);
  return [...new Set(urls)];
}

async function readNotifyKey(
  url: string,
  credential: string,
): Promise<{ value?: string; status: number }> {
  const headers: Record<string, string> = { apikey: credential };
  if (!credential.startsWith("sb_")) headers.Authorization = `Bearer ${credential}`;
  try {
    const res = await fetch(`${url}/rest/v1/internal_keys?select=value&name=eq.order_notify`, {
      headers,
    });
    if (!res.ok) return { status: res.status };
    const rows = (await res.json()) as { value?: string }[];
    return { value: rows?.[0]?.value || "", status: res.status };
  } catch {
    return { status: 0 };
  }
}

function equal(a: string, b: string): boolean {
  if (a.length !== b.length || a.length < 32) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkNotifyCaller(
  request: Request,
): Promise<{ ok: boolean; reason: string; credential?: string; notifyKey?: string }> {
  const given = (request.headers.get("x-notify-key") || "").trim();
  const auth = request.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7).replace(/\s+/g, "") : "";
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").replace(/\s+/g, "");
  const urls = candidateUrls();
  let lastStatus = 0;

  if (given.length >= 32) {
    const { validateNotifyKeyRpc } = await import("./notify-rpc.server");
    const verdict = await validateNotifyKeyRpc(given);
    if (verdict === true) return { ok: true, reason: "notify_key_rpc", notifyKey: given };
    if (verdict === false) return { ok: false, reason: "key_mismatch" };
    // RPC unavailable: fall through to the service-key checks below.
  }

  if (given.length >= 32 && serviceKey) {
    for (const url of urls) {
      const { value, status } = await readNotifyKey(url, serviceKey);
      lastStatus = status;
      if (value && equal(value, given)) return { ok: true, reason: "notify_key" };
      if (value) return { ok: false, reason: "key_mismatch" };
    }
    console.error("[notify-auth] internal_keys read failed, status:", lastStatus);
  }

  if (bearer.length >= 32) {
    if (serviceKey && equal(bearer, serviceKey))
      return { ok: true, reason: "bearer_env", credential: bearer };
    for (const url of urls) {
      const { value, status } = await readNotifyKey(url, bearer);
      lastStatus = status;
      if (value) return { ok: true, reason: "bearer_service", credential: bearer };
    }
    console.error("[notify-auth] bearer proof failed, status:", lastStatus);
  }

  if (given.length < 32 && bearer.length < 32) return { ok: false, reason: "no_credential" };
  if (!serviceKey && given.length >= 32) return { ok: false, reason: "no_service_key" };
  return { ok: false, reason: `read_${lastStatus || "error"}` };
}

export async function isTrustedNotifyCaller(request: Request): Promise<boolean> {
  return (await checkNotifyCaller(request)).ok;
}
