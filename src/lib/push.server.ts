import { buildPushPayload } from "@block65/webcrypto-web-push";

// Only real browser push services are accepted, so a stored address can never
// make the store server call an arbitrary host.
const PUSH_HOSTS = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "updates.push.services.mozilla.com",
  "web.push.apple.com",
];
const PUSH_HOST_SUFFIXES = [".notify.windows.com", ".push.apple.com", ".push.services.mozilla.com"];

export function isPushServiceEndpoint(endpoint: string): boolean {
  let url: URL;
  try { url = new URL(endpoint); } catch { return false; }
  if (url.protocol !== "https:" || url.port) return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOSTS.includes(host) || PUSH_HOST_SUFFIXES.some((s) => host.endsWith(s));
}

const b64url = (bytes: Uint8Array) => {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** The store's push signing keys: created once, kept in the private keys table. */
export async function getPushKeys(): Promise<{ publicKey: string; privateKey: string }> {
  const db = await admin();
  const read = async () => {
    const { data } = await db.from("internal_keys").select("name,value").in("name", ["push_public", "push_private"]);
    const publicKey = data?.find((r) => r.name === "push_public")?.value;
    const privateKey = data?.find((r) => r.name === "push_private")?.value;
    return publicKey && privateKey ? { publicKey, privateKey } : null;
  };
  const existing = await read();
  if (existing) return existing;
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", pair.privateKey);
  // Private half first: the pair counts as existing only once both rows are stored.
  const first = await db.from("internal_keys").insert({ name: "push_private", value: jwk.d ?? "" });
  if (!first.error) await db.from("internal_keys").insert({ name: "push_public", value: b64url(raw) });
  const stored = await read();
  if (!stored) throw new Error("push keys unavailable");
  return stored;
}

export async function requireAdmin(accessToken: string): Promise<string> {
  const db = await admin();
  const { data, error } = await db.auth.getUser(accessToken);
  const userId = data.user?.id;
  if (error || !userId) throw new Error("unauthorized");
  const { data: role } = await db.from("user_roles").select("id").eq("user_id", userId).eq("role", "admin").maybeSingle();
  if (!role) throw new Error("unauthorized");
  return userId;
}

export type PushContent = { id: string; title: string; body: string; url: string | null; image: string | null };

/** Sends one notification to every subscribed device; expired devices are removed. */
export async function sendPushToAll(content: PushContent): Promise<number> {
  const db = await admin();
  const keys = await getPushKeys();
  const vapid = { subject: "mailto:support@fpistor.com", publicKey: keys.publicKey, privateKey: keys.privateKey };
  const { data: subs } = await db.from("push_subscriptions").select("id,endpoint,p256dh,auth").limit(5000);
  const list = (subs ?? []).filter((s) => isPushServiceEndpoint(s.endpoint));
  let delivered = 0;
  const gone: string[] = [];
  const sendOne = async (s: (typeof list)[number]) => {
    try {
      const payload = await buildPushPayload(
        { data: content, options: { ttl: 86400, urgency: "high" } },
        { endpoint: s.endpoint, expirationTime: null, keys: { p256dh: s.p256dh, auth: s.auth } },
        vapid,
      );
      const res = await fetch(s.endpoint, payload);
      if (res.ok) delivered += 1;
      else if (res.status === 404 || res.status === 410) gone.push(s.id);
      else console.error(`[push] send failed [${res.status}]`);
    } catch (e) {
      console.error("[push] send error:", e instanceof Error ? e.message : "unknown");
    }
  };
  for (let i = 0; i < list.length; i += 20) await Promise.all(list.slice(i, i + 20).map(sendOne));
  if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
  return delivered;
}
