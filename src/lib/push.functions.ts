import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { callerClient, sendPushToAll } from "./push.server";

const adminInput = z.object({ accessToken: z.string().min(10).max(4000) });

export const adminSendNotification = createServerFn({ method: "POST" })
  .inputValidator((d) => adminInput.extend({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    // The database functions behind this reject anyone who is not an admin.
    const db = callerClient(data.accessToken);
    const { data: row } = await db.from("notifications").select("id,title,body,url,image_url").eq("id", data.id).maybeSingle();
    if (!row) return { ok: false as const, recipients: 0 };
    let recipients: number;
    try {
      recipients = await sendPushToAll(data.accessToken, { id: row.id, title: row.title, body: row.body, url: row.url, image: row.image_url });
    } catch (e) {
      console.error("[push] send failed:", e instanceof Error ? e.message : "unknown");
      return { ok: false as const, recipients: 0 };
    }
    const { error } = await db.from("notifications")
      .update({ status: "sent", recipients_count: recipients, sent_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) { console.error("[push] mark sent failed:", error.message); return { ok: false as const, recipients }; }
    return { ok: true as const, recipients };
  });
