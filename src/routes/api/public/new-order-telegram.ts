import { createFileRoute } from "@tanstack/react-router";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
  "Access-Control-Max-Age": "86400",
};

export const Route = createFileRoute("/api/public/new-order-telegram")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      POST: async ({ request }) => {
        const fallback = request.clone();
        const { checkNotifyCaller } = await import("@/lib/notify-auth.server");
        const auth = await checkNotifyCaller(request);
        if (!auth.ok) {
          const { forwardNotifyToLegacy } = await import("@/lib/notify-proxy.server");
          return forwardNotifyToLegacy(request, "/api/public/new-order-telegram", auth.reason);
        }
        const forward = async (reason: string) => {
          const { forwardNotifyToLegacy } = await import("@/lib/notify-proxy.server");
          return forwardNotifyToLegacy(fallback, "/api/public/new-order-telegram", reason);
        };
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

        try {
          const { isChannelEnabled } = await import("@/lib/notify-settings.server");
          if (!(await isChannelEnabled("notify_admin_telegram"))) {
            console.error("[telegram] channel disabled in dashboard settings");
            return Response.json({ success: false, reason: "channel_disabled" }, { headers: CORS });
          }

          const { serverSupabase } = await import("@/lib/whatsapp.server");
          const {
            resolveTelegramConfig,
            missingTelegramFields,
            sendTelegramNotice,
            fmtIQD,
            escHtml,
            safeHttpUrl,
          } = await import("@/lib/telegram.server");

          const supabase = serverSupabase();
          // RPC path: bot config from notify_private_settings (validated
          // trigger key), env vars as fallback; no service credential.
          let cfg: any;
          if (auth.notifyKey) {
            const { fetchPrivateSettings } = await import("@/lib/notify-rpc.server");
            const priv = await fetchPrivateSettings(auth.notifyKey, [
              "telegram_bot_token",
              "telegram_chat_id",
            ]);
            const botToken = String(
              priv["telegram_bot_token"] || process.env["TELEGRAM_BOT_TOKEN"] || "",
            ).trim();
            const chatId = String(
              priv["telegram_chat_id"] || process.env["TELEGRAM_CHAT_ID"] || "",
            ).trim();
            const lovable = String(process.env["LOVABLE_API_KEY"] || "").trim();
            const connection = String(process.env["TELEGRAM_API_KEY"] || "").trim();
            const gatewayKeys = lovable && connection ? { lovable, connection } : null;
            cfg = {
              mode: botToken && chatId ? "direct" : gatewayKeys && chatId ? "gateway" : "none",
              botToken,
              chatId,
              gatewayKeys,
            };
          } else {
            cfg = await resolveTelegramConfig(supabase);
          }
          if (cfg.mode === "none") {
            const missing = missingTelegramFields(cfg);
            console.error("[telegram] missing credentials:", missing.join(", "));
            return forward("local_telegram_not_configured");
          }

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
            ? { data: null, error: null }
            : await supabase
                .from("orders")
                .select(
                  "id, customer_name, customer_phone, customer_email, total, payment_method_name, payment_proof_url, created_at",
                )
                .eq("id", orderId)
                .maybeSingle();

          if (direct.data) {
            order = direct.data;
            const { data: rows } = await supabase
              .from("order_items")
              .select("product_name, quantity, unit_price")
              .eq("order_id", orderId);
            items = rows || [];
          } else if (direct.error) {
            console.error("[telegram] direct order read failed:", direct.error.message);
          }

          if (!order) {
            console.error("[telegram] order not found:", orderId);
            return forward("local_order_read_failed");
          }

          if (Date.now() - new Date(order.created_at).getTime() > 15 * 60 * 1000) {
            return Response.json(
              { success: false, reason: "order_too_old" },
              { status: 409, headers: CORS },
            );
          }

          const shortId = String(order.id).slice(0, 8).toUpperCase();
          const itemsLines = (items || [])
            .map(
              (i: any) =>
                `• ${escHtml(i.product_name)} × ${i.quantity} — ${fmtIQD(Number(i.unit_price) * Number(i.quantity))}`,
            )
            .join("\n");

          const caption =
            `🛒 <b>طلب جديد — FPI STOR</b>\n\n` +
            `🆔 <code>#${shortId}</code>\n` +
            `👤 ${escHtml(order.customer_name)}\n` +
            `📞 <code>${escHtml(order.customer_phone)}</code>\n` +
            (order.customer_email ? `✉️ ${escHtml(order.customer_email)}\n` : "") +
            `💳 ${escHtml(order.payment_method_name || "—")}\n\n` +
            `<b>المنتجات:</b>\n${itemsLines || "—"}\n\n` +
            `💰 <b>الإجمالي:</b> ${fmtIQD(Number(order.total))}`;

          const rawProof = String(order.payment_proof_url || "").trim();
          let proofUrl = safeHttpUrl(rawProof);
          if (!proofUrl && rawProof && !auth.notifyKey) {
            const objectPath = rawProof.replace(/^shop-assets\//, "").replace(/^\/+/, "");
            if (objectPath.startsWith("payment-proofs/")) {
              const { data: signed, error: signError } = await supabase.storage
                .from("shop-assets")
                .createSignedUrl(objectPath, 60 * 60);
              if (signError)
                console.error("[telegram] payment proof signing failed:", signError.message);
              proofUrl = safeHttpUrl(signed?.signedUrl);
            }
          }

          const res = await sendTelegramNotice(cfg, caption, proofUrl);
          if (!res.ok) {
            console.error("[telegram] order notice failed:", JSON.stringify(res));
            return forward("local_telegram_send_failed");
          }
          return Response.json({ success: true }, { headers: CORS });
        } catch (e: any) {
          console.error("[telegram] handler threw:", e?.message || e);
          return forward("local_telegram_threw");
        }
      },
    },
  },
});
