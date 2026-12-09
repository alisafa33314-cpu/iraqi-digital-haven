import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getPushKeys, isPushServiceEndpoint, requireAdmin, sendPushToAll } from "./push.server";

const key = z.string().min(16).max(300).regex(/^[A-Za-z0-9_\-+/=]+$/);
const subscription = z.object({
  endpoint: z.string().url().max(1000).refine(isPushServiceEndpoint, "unsupported push service"),
  p256dh: key,
  auth: key,
  deviceInfo: z.string().max(300).optional(),
  accessToken: z.string().max(4000).optional(),
});

export const getPushPublicKey = createServerFn({ method: "GET" }).handler(async () => {
  const { publicKey } = await getPushKeys();
  return { publicKey };
});

export const savePushSubscription = createServerFn({ method: "POST" })
  .inputValidator((d) => subscription.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let userId: string | null = null;
    if (data.accessToken) {
      const { data: auth } = await supabaseAdmin.auth.getUser(data.accessToken);
      userId = auth.user?.id ?? null;
    }
    const { error } = await supabaseAdmin.from("push_subscriptions").upsert(
      { endpoint: data.endpoint, p256dh: data.p256dh, auth: data.auth, user_id: userId, device_info: data.deviceInfo ?? null },
      { onConflict: "endpoint" },
    );
    if (error) { console.error("[push] save failed:", error.message); return { ok: false }; }
    return { ok: true };
  });

const adminInput = z.object({ accessToken: z.string().min(10).max(4000) });

export const adminPushStats = createServerFn({ method: "POST" })
  .inputValidator((d) => adminInput.parse(d))
  .handler(async ({ data }) => {
    await requireAdmin(data.accessToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [subs, sent] = await Promise.all([
      supabaseAdmin.from("push_subscriptions").select("id", { count: "exact", head: true }),
      supabaseAdmin.from("notifications").select("id", { count: "exact", head: true }).eq("status", "sent"),
    ]);
    return { subscribers: subs.count ?? 0, sent: sent.count ?? 0 };
  });

export const adminSendNotification = createServerFn({ method: "POST" })
  .inputValidator((d) => adminInput.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin(data.accessToken);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("notifications").select("id,title,body,url,image_url").eq("id", data.id).maybeSingle();
    if (!row) return { ok: false as const, recipients: 0 };
    const recipients = await sendPushToAll({ id: row.id, title: row.title, body: row.body, url: row.url, image: row.image_url });
    const { error } = await supabaseAdmin.from("notifications")
      .update({ status: "sent", recipients_count: recipients, sent_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) { console.error("[push] mark sent failed:", error.message); return { ok: false as const, recipients }; }
    return { ok: true as const, recipients };
  });
