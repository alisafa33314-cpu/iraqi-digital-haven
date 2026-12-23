import { createFileRoute } from "@tanstack/react-router";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Customer WhatsApp order notifications (Green API), called by the
// trg_customer_whatsapp database trigger on order insert (received) and
// on the transition to completed/delivered (completed).
//
// Deliberately NOT forwarded to the legacy Lovable deployment: that code
// has no customer-WhatsApp route, so forwarding could only lose the
// message. Every failure here is non-blocking — the trigger is async
// (pg_net), the order and the other notifications are unaffected, and a
// failed send releases its dedupe claim so a later retry can still send.
// The subscription password is never included; the message points the
// customer to «طلباتي» where email/password are tap-to-copy rows.
export const Route = createFileRoute("/api/public/customer-order-whatsapp")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { checkNotifyCaller } = await import("@/lib/notify-auth.server");
        const auth = await checkNotifyCaller(request);
        if (!auth.ok) {
          return Response.json(
            { success: false, reason: auth.reason },
            { status: 401, headers: { "X-Notify-Auth": auth.reason } },
          );
        }

        let orderId = "";
        let eventRaw: unknown = "";
        try {
          const body = (await request.json()) as { orderId?: unknown; event?: unknown };
          orderId = String(body?.orderId || "");
          eventRaw = body?.event;
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        if (!UUID_RE.test(orderId)) {
          return Response.json({ error: "invalid_order_id" }, { status: 400 });
        }

        const { isCustomerWhatsAppEvent } = await import("@/lib/customer-whatsapp");
        if (!isCustomerWhatsAppEvent(eventRaw)) {
          return Response.json({ error: "invalid_event" }, { status: 400 });
        }
        const event = eventRaw;

        const { isChannelEnabled } = await import("@/lib/notify-settings.server");
        if (!(await isChannelEnabled("notify_customer_whatsapp"))) {
          return Response.json({ success: false, reason: "channel_disabled" });
        }

        // The bundle/claim/settings RPCs all need the validated trigger
        // key; without it there is no safe path on this host.
        if (!auth.notifyKey) {
          console.warn("[customer-whatsapp] no validated notify key; skipping", event);
          return Response.json({ success: false, reason: "notify_key_unavailable" });
        }
        const notifyKey = auth.notifyKey;

        const {
          fetchOrderBundle,
          fetchPrivateSettings,
          claimCustomerWhatsApp,
          releaseCustomerWhatsApp,
          markCustomerWhatsApp,
        } = await import("@/lib/notify-rpc.server");
        const { normalizeIraqiWhatsApp, buildCustomerWhatsAppMessage, shouldSendCustomerWhatsApp } =
          await import("@/lib/customer-whatsapp");

        const bundle = await fetchOrderBundle(notifyKey, orderId);
        if (!bundle) {
          return Response.json({ success: false, reason: "order_read_failed" });
        }
        const order = bundle.order;
        const status = String(order.status || "");
        if (event === "completed" && !["completed", "delivered"].includes(status)) {
          return Response.json({ success: false, reason: "order_not_completed" });
        }
        if (event === "received" && ["cancelled", "rejected"].includes(status)) {
          return Response.json({ success: false, reason: "order_cancelled" });
        }

        const phone = normalizeIraqiWhatsApp(order.customer_phone);
        if (!phone) {
          console.warn("[customer-whatsapp] invalid customer phone; skipping", event);
          return Response.json({ success: false, reason: "invalid_phone" });
        }

        const claimed = await claimCustomerWhatsApp(notifyKey, orderId, event);
        if (!shouldSendCustomerWhatsApp(claimed)) {
          return Response.json({
            success: false,
            reason: claimed === null ? "claim_unavailable" : "already_sent",
          });
        }

        try {
          const priv = await fetchPrivateSettings(notifyKey, [
            "greenapi_id_instance",
            "greenapi_api_token",
          ]);
          const cfg = {
            idInstance: String(
              priv["greenapi_id_instance"] || process.env["GREEN_API_ID_INSTANCE"] || "",
            ).trim(),
            apiToken: String(
              priv["greenapi_api_token"] || process.env["GREEN_API_TOKEN"] || "",
            ).trim(),
          };
          if (!cfg.idInstance || !cfg.apiToken) {
            await releaseCustomerWhatsApp(notifyKey, orderId, event);
            return Response.json({ success: false, reason: "whatsapp_not_configured" });
          }

          const message = buildCustomerWhatsAppMessage({
            event,
            order: order as any,
            items: bundle.items as any,
          });
          const { sendWhatsAppTo } = await import("@/lib/whatsapp.server");
          const result = await sendWhatsAppTo(cfg, phone, message);
          if (!result.ok) {
            await releaseCustomerWhatsApp(notifyKey, orderId, event);
            console.warn("[customer-whatsapp] Green API send failed", event, result.status);
            return Response.json({ success: false, reason: "send_failed" });
          }

          await markCustomerWhatsApp(notifyKey, orderId, event);
          return Response.json({
            success: true,
            event,
            id: (result.body as any)?.idMessage ?? null,
          });
        } catch (e) {
          await releaseCustomerWhatsApp(notifyKey, orderId, event).catch(() => {});
          console.warn(
            "[customer-whatsapp] send threw",
            event,
            e instanceof Error ? e.message : "unknown",
          );
          return Response.json({ success: false, reason: "send_threw" });
        }
      },
    },
  },
});
