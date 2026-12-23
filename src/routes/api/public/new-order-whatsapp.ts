import { createFileRoute } from "@tanstack/react-router";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export const Route = createFileRoute("/api/public/new-order-whatsapp")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const fallback = request.clone();
        const { checkNotifyCaller } = await import("@/lib/notify-auth.server");
        const auth = await checkNotifyCaller(request);
        if (!auth.ok) {
          const { forwardNotifyToLegacy } = await import("@/lib/notify-proxy.server");
          return forwardNotifyToLegacy(request, "/api/public/new-order-whatsapp", auth.reason);
        }
        const forward = async (reason: string) => {
          const { forwardNotifyToLegacy } = await import("@/lib/notify-proxy.server");
          return forwardNotifyToLegacy(fallback, "/api/public/new-order-whatsapp", reason);
        };

        const { isChannelEnabled } = await import("@/lib/notify-settings.server");
        if (!(await isChannelEnabled("notify_admin_whatsapp"))) {
          return Response.json({ success: false, reason: "channel_disabled" }, { headers: CORS });
        }

        const {
          serverSupabase,
          publicSupabase,
          resolveGreenConfig,
          sendWhatsApp,
          fmtIQD,
          missingGreenFields,
          normalizePhone,
        } = await import("@/lib/whatsapp.server");

        // RPC path must not use the (wrong-project) service key as apikey:
        // whatsapp_notify_order is granted to anon, so call it publicly.
        const supabase = auth.notifyKey ? publicSupabase() : serverSupabase();

        let orderId = "";
        try {
          const body = await request.json();
          orderId = String((body as any)?.orderId || "");
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400, headers: CORS });
        }
        if (!UUID_RE.test(orderId)) {
          return Response.json({ error: "invalid_order_id" }, { status: 400, headers: CORS });
        }

        // Primary path: the database sends the WhatsApp message itself (security-definer
        // RPC reads Green API settings + order rows, then calls Green API via pg_net).
        // This works from any host/domain and needs no service-role key or env vars.
        try {
          const { data, error } = await supabase.rpc("whatsapp_notify_order" as any, {
            _order_id: orderId,
          });
          const res = (data as any) || {};
          if (!error && res.success) {
            return Response.json(
              { success: true, via: "db", reason: res.reason ?? null },
              { headers: CORS },
            );
          }
        } catch {
          // fall through to the direct fetch path below
        }

        let cfg: any;
        if (auth.notifyKey) {
          const { fetchPrivateSettings } = await import("@/lib/notify-rpc.server");
          const priv = await fetchPrivateSettings(auth.notifyKey, [
            "greenapi_id_instance",
            "greenapi_api_token",
            "greenapi_admin_phone",
          ]);
          cfg = {
            idInstance: String(
              priv["greenapi_id_instance"] || process.env["GREEN_API_ID_INSTANCE"] || "",
            ).trim(),
            apiToken: String(
              priv["greenapi_api_token"] || process.env["GREEN_API_TOKEN"] || "",
            ).trim(),
            phone: normalizePhone(
              priv["greenapi_admin_phone"] || process.env["GREEN_API_ADMIN_PHONE"] || "",
            ),
          };
        } else {
          cfg = await resolveGreenConfig(supabase);
        }
        const missing = missingGreenFields(cfg);
        if (missing.length) {
          return forward("local_whatsapp_not_configured");
        }

        // Works with service role (direct read) or publishable key (security-definer RPC).
        let order: any = null;
        let items: any[] = [];

        if (auth.notifyKey) {
          const { fetchOrderBundle } = await import("@/lib/notify-rpc.server");
          const bundle = await fetchOrderBundle(auth.notifyKey, orderId);
          if (bundle) {
            order = bundle.order;
            items = bundle.items;
          }
        }

        const direct = order
          ? { data: null }
          : await supabase
              .from("orders")
              .select(
                "id, customer_name, customer_phone, customer_email, total, payment_method_name, created_at",
              )
              .eq("id", orderId)
              .maybeSingle();

        if (direct.data) {
          order = direct.data;
          const { data } = await supabase
            .from("order_items")
            .select("product_name, quantity, unit_price")
            .eq("order_id", orderId);
          items = data || [];
        }

        if (!order) {
          return forward("local_order_read_failed");
        }

        const itemLines = items
          .map(
            (i: any) =>
              `• ${i.product_name} × ${i.quantity} — ${fmtIQD(Number(i.unit_price) * i.quantity)}`,
          )
          .join("\n");

        const message =
          `🛒 *طلب جديد — FPI STOR*\n\n` +
          `🆔 رقم الطلب: ${String(order.id).slice(0, 8).toUpperCase()}\n` +
          `👤 الزبون: ${order.customer_name}\n` +
          `📞 الهاتف: ${order.customer_phone}\n` +
          (order.customer_email ? `✉️ الإيميل: ${order.customer_email}\n` : "") +
          `\n*المنتجات:*\n${itemLines || "—"}\n\n` +
          `💳 وسيلة الدفع: ${order.payment_method_name || "—"}\n` +
          `💰 الإجمالي: ${fmtIQD(Number(order.total))}`;

        try {
          const r = await sendWhatsApp(cfg, message);
          if (!r.ok) {
            return forward("local_whatsapp_send_failed");
          }
          return Response.json(
            { success: true, id: (r.body as any)?.idMessage },
            { headers: CORS },
          );
        } catch (e: any) {
          return forward("local_whatsapp_threw");
        }
      },
    },
  },
});
