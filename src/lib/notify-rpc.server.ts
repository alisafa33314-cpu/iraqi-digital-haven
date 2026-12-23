// Calls to the notify_* security-definer RPCs (migration
// 20261223160000_notify_key_rpcs.sql). The RPCs validate the trigger's
// X-Notify-Key against public.internal_keys inside the database, so these
// calls only need the public publishable/anon key -- never the service-role
// key, which the externally hosted store does not have a working copy of.
// URL and public key are resolved as a pair from the same env source so a
// URL from one project is never mixed with a key from another.

import { createClient } from "@supabase/supabase-js";

function publicClient() {
  const pairs: [string | undefined, string | undefined][] = [
    [
      process.env.VITE_SUPABASE_URL,
      process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY,
    ],
    [
      process.env.SUPABASE_URL,
      process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY,
    ],
  ];
  for (const [rawUrl, rawKey] of pairs) {
    const url = (rawUrl || "").trim().replace(/\/+$/, "");
    const key = (rawKey || "").replace(/\s+/g, "");
    if (!url || !key) continue;
    return createClient(url, key, {
      auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: any, init: any) => {
          const headers = new Headers(init?.headers);
          // New publishable keys are opaque, not bearer tokens.
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    }) as any;
  }
  return null;
}

async function callRpc(name: string, args: Record<string, unknown>) {
  const client = publicClient();
  if (!client) return { data: null, error: { code: "no_public_client" } };
  try {
    const { data, error } = await client.rpc(name, args);
    return { data, error };
  } catch {
    return { data: null, error: { code: "rpc_threw" } };
  }
}

/**
 * True/false when the RPC answered; null when it is unavailable (migration
 * not applied yet, network failure) so callers can fall back to the older
 * service-key check instead of rejecting a genuine trigger call.
 */
export async function validateNotifyKeyRpc(key: string): Promise<boolean | null> {
  const { data, error } = await callRpc("notify_validate_key", { _key: key });
  if (error) return null;
  return data === true;
}

export type NotifyOrderBundle = {
  order: Record<string, any>;
  items: Record<string, any>[];
  activations: { name: string; steps: string; images: string[] }[];
};

export async function fetchOrderBundle(
  key: string,
  orderId: string,
): Promise<NotifyOrderBundle | null> {
  const { data, error } = await callRpc("notify_order_bundle", {
    _key: key,
    _order_id: orderId,
  });
  if (error || !data?.order) return null;
  return data as NotifyOrderBundle;
}

export type NotifyPushMaterial = {
  order: Record<string, any>;
  items: { product_name: string; quantity: number }[];
  public_key: string | null;
  private_key: string | null;
  devices: { id: string; endpoint: string; p256dh: string; auth: string }[];
};

export async function fetchPushMaterial(
  key: string,
  orderId: string,
  kind: "admin" | "status",
): Promise<NotifyPushMaterial | null> {
  const { data, error } = await callRpc("notify_push_material", {
    _key: key,
    _order_id: orderId,
    _kind: kind,
  });
  if (error || !data?.order) return null;
  return data as NotifyPushMaterial;
}

export async function removePushDevicesRpc(key: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await callRpc("notify_push_remove", { _key: key, _ids: ids });
}

export async function fetchPrivateSettings(
  key: string,
  keys: string[],
): Promise<Record<string, string>> {
  const { data, error } = await callRpc("notify_private_settings", {
    _key: key,
    _keys: keys,
  });
  if (error || !data || typeof data !== "object") return {};
  return data as Record<string, string>;
}

export async function enqueueEmailRpc(opts: {
  key: string;
  messageId: string;
  templateName: string;
  recipientEmail: string;
  unsubscribeToken: string;
  payload: Record<string, any>;
}): Promise<{ ok: boolean; error?: string }> {
  const { data, error } = await callRpc("notify_enqueue_email", {
    _key: opts.key,
    _message_id: opts.messageId,
    _template_name: opts.templateName,
    _recipient_email: opts.recipientEmail,
    _unsubscribe_token: opts.unsubscribeToken,
    _payload: opts.payload,
  });
  if (error) return { ok: false, error: "enqueue_rpc_failed" };
  if (data?.ok) return { ok: true };
  return { ok: false, error: String(data?.error || "enqueue_failed") };
}

export type RestockClaim = {
  product: {
    id: string;
    name: string;
    price: number;
    description: string | null;
    variant_label: string | null;
  } | null;
  requests: { id: string; email: string }[];
};

export async function claimRestock(key: string, productId: string): Promise<RestockClaim | null> {
  const { data, error } = await callRpc("notify_claim_restock", {
    _key: key,
    _product_id: productId,
  });
  if (error || !data) return null;
  return data as RestockClaim;
}

export async function releaseRestock(key: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  await callRpc("notify_release_restock", { _key: key, _ids: ids });
}

export type RenewalCandidate = {
  order_item_id: string;
  order_id: string;
  customer_name: string | null;
  customer_email: string;
  delivered_at: string;
  product_id: string | null;
  product_name: string;
  product_description: string;
  variant_label: string | null;
  price: number;
};

export async function fetchRenewalCandidates(key: string): Promise<RenewalCandidate[] | null> {
  const { data, error } = await callRpc("notify_renewal_candidates", { _key: key });
  if (error || !Array.isArray(data)) return null;
  return data as RenewalCandidate[];
}

export async function claimRenewal(
  key: string,
  orderItemId: string,
  expiryAt: string,
): Promise<boolean> {
  const { data, error } = await callRpc("notify_claim_renewal", {
    _key: key,
    _order_item_id: orderItemId,
    _expiry_at: expiryAt,
  });
  return !error && data === true;
}

// Customer WhatsApp dedupe (migration 20261224011700_customer_whatsapp.sql).
// claim returns true only for the first caller, false for a duplicate
// trigger/retry, and null when the RPC is unavailable (migration not
// applied yet) so the route can skip instead of risking a double send.
export async function claimCustomerWhatsApp(
  key: string,
  orderId: string,
  event: "received" | "completed",
): Promise<boolean | null> {
  const { data, error } = await callRpc("notify_claim_customer_whatsapp", {
    _key: key,
    _order_id: orderId,
    _event: event,
  });
  if (error) return null;
  return data === true;
}

export async function releaseCustomerWhatsApp(
  key: string,
  orderId: string,
  event: "received" | "completed",
): Promise<void> {
  await callRpc("notify_release_customer_whatsapp", {
    _key: key,
    _order_id: orderId,
    _event: event,
  });
}

export async function markCustomerWhatsApp(
  key: string,
  orderId: string,
  event: "received" | "completed",
): Promise<void> {
  await callRpc("notify_mark_customer_whatsapp", {
    _key: key,
    _order_id: orderId,
    _event: event,
  });
}
