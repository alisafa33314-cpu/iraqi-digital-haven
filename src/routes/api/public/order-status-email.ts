import { createFileRoute } from "@tanstack/react-router";

/**
 * Called by the database trigger on public.orders when status becomes
 * 'completed' / 'delivered'. Authenticated with the service-role key
 * (stored in Vault as email_queue_service_role_key).
 */
export const Route = createFileRoute("/api/public/order-status-email")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isChannelEnabled } = await import("@/lib/notify-settings.server");
        if (!(await isChannelEnabled("notify_customer_email"))) {
          return Response.json({ success: false, reason: "channel_disabled" });
        }
        const { sendTemplateEmailInternal } = await import("@/lib/email/send-internal.server");
        const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
        const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").replace(/\s+/g, "");

        const fallback = request.clone();
        const { checkNotifyCaller } = await import("@/lib/notify-auth.server");
        const auth = await checkNotifyCaller(request);
        if (!auth.ok) {
          const { forwardNotifyToLegacy } = await import("@/lib/notify-proxy.server");
          return forwardNotifyToLegacy(request, "/api/public/order-status-email", auth.reason);
        }
        const forward = async (reason: string) => {
          const { forwardNotifyToLegacy } = await import("@/lib/notify-proxy.server");
          return forwardNotifyToLegacy(fallback, "/api/public/order-status-email", reason);
        };
        if (!auth.notifyKey && !auth.credential && (!supabaseUrl || !serviceKey)) {
          return forward("local_not_configured");
        }

        let orderId = "";
        try {
          const body = await request.json();
          orderId = String(body?.orderId ?? body?.record?.id ?? "");
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        if (!/^[0-9a-f-]{36}$/i.test(orderId)) {
          return Response.json({ error: "invalid_order_id" }, { status: 400 });
        }

        // Order data: notify_order_bundle RPC when the trigger key was
        // validated in the DB; otherwise the proven trigger Bearer /
        // service credential client as before.
        let order: any = null;
        let items: any[] = [];
        let activations: { name: string; steps: string; images: string[] }[] = [];
        if (auth.notifyKey) {
          const { fetchOrderBundle } = await import("@/lib/notify-rpc.server");
          const bundle = await fetchOrderBundle(auth.notifyKey, orderId);
          if (!bundle) return forward("local_order_read_failed");
          order = bundle.order;
          items = bundle.items;
          activations = bundle.activations;
        } else {
          const { createClient } = await import("@supabase/supabase-js");
          const credential = auth.credential || serviceKey;
          const supabase = createClient(
            process.env.VITE_SUPABASE_URL || supabaseUrl || "",
            credential,
            {
              auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
              global: {
                fetch: (input: any, init: any) => {
                  const headers = new Headers(init?.headers);
                  if (
                    credential.startsWith("sb_") &&
                    headers.get("Authorization") === `Bearer ${credential}`
                  ) {
                    headers.delete("Authorization");
                  }
                  headers.set("apikey", credential);
                  return fetch(input, { ...init, headers });
                },
              },
            },
          ) as any;

          const { data, error: orderError } = await supabase
            .from("orders")
            .select(
              "id, customer_name, customer_email, total, status, subscription_info, delivered_accounts, subscription_image_urls, subscription_image_url",
            )
            .eq("id", orderId)
            .maybeSingle();

          if (orderError || !data) return forward("local_order_read_failed");
          order = data;

          const { data: rows } = await supabase
            .from("order_items")
            .select("product_id, product_name, quantity, unit_price")
            .eq("order_id", orderId);
          items = rows || [];

          const productIds = Array.from(
            new Set(items.map((i: any) => i.product_id).filter(Boolean)),
          );
          if (productIds.length > 0) {
            const { data: prods } = await supabase
              .from("products")
              .select("id, name, activation_instructions, activation_images")
              .in("id", productIds as string[]);
            activations = ((prods || []) as any[])
              .map((prod) => ({
                name: prod.name as string,
                steps: (prod.activation_instructions || "") as string,
                images: (Array.isArray(prod.activation_images)
                  ? prod.activation_images
                  : []) as string[],
              }))
              .filter((a) => a.steps || a.images.length > 0);
          }
        }

        if (!["completed", "delivered"].includes(String(order.status))) {
          return Response.json({ success: false, reason: "order_not_completed" });
        }
        if (!order.customer_email) {
          return Response.json({ success: false, reason: "no_email" });
        }

        const images =
          (order.subscription_image_urls && order.subscription_image_urls.length > 0
            ? order.subscription_image_urls
            : order.subscription_image_url
              ? [order.subscription_image_url]
              : []) ?? [];

        const result = await sendTemplateEmailInternal({
          templateName: "order-delivered",
          recipientEmail: order.customer_email,
          idempotencyKey: `order-delivered-${orderId}`,
          serviceKey: auth.credential || serviceKey,
          notifyKey: auth.notifyKey,
          templateData: {
            orderId: order.id,
            customerName: order.customer_name,
            subscriptionInfo: order.subscription_info || "",
            deliveredAccounts: order.delivered_accounts,
            images,
            items: (items || []).map((i: any) => ({
              name: i.product_name,
              qty: i.quantity,
              price: Number(i.unit_price),
            })),
            total: Number(order.total),
            activations,
          },
        });

        if (!result.ok) return forward("local_send_failed");
        return Response.json({ success: true });
      },
    },
  },
});
