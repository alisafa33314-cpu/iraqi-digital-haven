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

type Device = { id: string; endpoint: string; p256dh: string; auth: string };
type Vapid = { subject: string; publicKey: string; privateKey: string };
const SUBJECT = "mailto:support@fpistor.com";

/** Sends to the given devices; returns how many accepted it and which devices no longer exist. */
async function deliverPush(vapid: Vapid, devices: Device[], content: PushContent, ttl = 86400) {
  const list = devices.filter((s) => isPushServiceEndpoint(s.endpoint));
  let delivered = 0;
  const gone: string[] = [];
  const sendOne = async (s: Device) => {
    try {
      const payload = await buildPushPayload(
        { data: content, options: { ttl, urgency: "high" } },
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
  return { delivered, gone };
}

/** Sends one notification to every subscribed device; expired devices are removed. Admin callers only. */
export async function sendPushToAll(accessToken: string, content: PushContent): Promise<number> {
  const db = callerClient(accessToken);
  const { data, error } = await db.rpc("admin_push_material");
  if (error) throw new Error("unauthorized");
  const material = data as unknown as Material;
  if (!material.public_key || !material.private_key) throw new Error("push keys unavailable");
  const { delivered, gone } = await deliverPush(
    { subject: SUBJECT, publicKey: material.public_key, privateKey: material.private_key },
    material.subscriptions,
    content,
  );
  if (gone.length) await db.rpc("admin_push_remove", { _ids: gone });
  return delivered;
}

export type OrderPushResult = { ok: true; recipients: number } | { ok: false; reason: "order_not_found" | "order_too_old" | "keys_unavailable" };

/**
 * Alerts the admins' own devices about a new order. Runs only behind the
 * database-trigger key check, and never touches the customers' notification list.
 */
export async function sendOrderPushToAdmins(orderId: string): Promise<OrderPushResult> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { adminOrderRecipients, orderPushContent } = await import("./order-push");
  const { data: order } = await supabaseAdmin
    .from("orders").select("id,total,payment_method_name,created_at").eq("id", orderId).maybeSingle();
  if (!order) return { ok: false, reason: "order_not_found" };
  if (Date.now() - new Date(order.created_at).getTime() > 15 * 60 * 1000) return { ok: false, reason: "order_too_old" };

  const [items, devices, admins, keys] = await Promise.all([
    supabaseAdmin.from("order_items").select("product_name,quantity").eq("order_id", orderId),
    supabaseAdmin.from("push_subscriptions").select("id,endpoint,p256dh,auth,user_id,is_admin").eq("is_admin", true).limit(200),
    supabaseAdmin.from("user_roles").select("user_id").eq("role", "admin"),
    supabaseAdmin.from("internal_keys").select("name,value").in("name", ["push_public", "push_private"]),
  ]);
  const publicKey = keys.data?.find((k) => k.name === "push_public")?.value;
  const privateKey = keys.data?.find((k) => k.name === "push_private")?.value;
  if (!publicKey || !privateKey) return { ok: false, reason: "keys_unavailable" };

  const recipients = adminOrderRecipients(devices.data ?? [], (admins.data ?? []).map((a) => a.user_id));
  if (!recipients.length) return { ok: true, recipients: 0 };
  const { delivered, gone } = await deliverPush(
    { subject: SUBJECT, publicKey, privateKey }, recipients, orderPushContent(order, items.data ?? []), 3600,
  );
  if (gone.length) await supabaseAdmin.from("push_subscriptions").delete().in("id", gone);
  return { ok: true, recipients: delivered };
}
