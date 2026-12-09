import { buildPushPayload } from "@block65/webcrypto-web-push";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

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

/**
 * A client acting as the signed-in caller. Every admin push database function
 * checks the admin role itself, so no privileged server credential is needed
 * and the same code runs on any host.
 */
export function callerClient(accessToken: string) {
  const url = process.env["SUPABASE_URL"] ?? process.env["VITE_SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("backend not configured");
  return createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type PushContent = { id: string; title: string; body: string; url: string | null; image: string | null };
type Material = { public_key: string | null; private_key: string | null; subscriptions: { id: string; endpoint: string; p256dh: string; auth: string }[] };

/** Sends one notification to every subscribed device; expired devices are removed. Admin callers only. */
export async function sendPushToAll(accessToken: string, content: PushContent): Promise<number> {
  const db = callerClient(accessToken);
  const { data, error } = await db.rpc("admin_push_material");
  if (error) throw new Error("unauthorized");
  const material = data as unknown as Material;
  if (!material.public_key || !material.private_key) throw new Error("push keys unavailable");
  const vapid = { subject: "mailto:support@fpistor.com", publicKey: material.public_key, privateKey: material.private_key };
  const list = material.subscriptions.filter((s) => isPushServiceEndpoint(s.endpoint));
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
  if (gone.length) await db.rpc("admin_push_remove", { _ids: gone });
  return delivered;
}
