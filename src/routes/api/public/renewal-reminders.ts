import { createFileRoute } from "@tanstack/react-router";

// Called daily by pg_cron (X-Notify-Key, 09:15 Baghdad). Finds completed
// subscriptions expiring within 3 days and enqueues one luxury renewal
// email per order item, deduplicated in the DB (renewal_reminders_sent).
// Expiry is derived: completed order updated_at (approx. delivery) +
// duration parsed from the product name/variant label — the orders table
// has no delivered_at/expiry columns. Unknown duration = never reminded.
export const Route = createFileRoute("/api/public/renewal-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { checkNotifyCaller } = await import("@/lib/notify-auth.server");
        const auth = await checkNotifyCaller(request);
        if (!auth.ok || !auth.notifyKey) {
          return Response.json(
            { error: "unauthorized" },
            { status: 401, headers: { "X-Notify-Auth": auth.reason } },
          );
        }

        const { fetchRenewalCandidates, claimRenewal } = await import("@/lib/notify-rpc.server");
        const candidates = await fetchRenewalCandidates(auth.notifyKey);
        if (!candidates) {
          return Response.json({ error: "candidates_failed" }, { status: 502 });
        }

        const { productDuration } = await import("@/lib/product-listing");
        const { renewalDue, subscriptionExpiry } = await import("@/lib/stock-notify");
        const { sendTemplateEmailInternal } = await import("@/lib/email/send-internal.server");
        const { productCanonical } = await import("@/lib/product-urls");

        let sent = 0;
        let due = 0;
        for (const c of candidates) {
          const durationDays = productDuration({
            name: c.product_name,
            description: c.product_description || "",
            variantLabel: c.variant_label,
          });
          if (
            !renewalDue({
              deliveredAt: c.delivered_at,
              durationDays,
              alreadyReminded: false,
            })
          ) {
            continue;
          }
          due++;
          const expiry = subscriptionExpiry(c.delivered_at, durationDays as number);
          if (!expiry) continue;
          // Claim first: the primary key makes double-reminding impossible
          // even if the cron or this route runs twice.
          const claimed = await claimRenewal(auth.notifyKey, c.order_item_id, expiry.toISOString());
          if (!claimed) continue;
          const productUrl = c.product_id
            ? productCanonical({
                id: c.product_id,
                name: c.product_name,
                description: c.product_description || "",
                variantLabel: c.variant_label,
              })
            : "https://fpistor.com";
          const r = await sendTemplateEmailInternal({
            notifyKey: auth.notifyKey,
            templateName: "renewal-reminder",
            recipientEmail: c.customer_email,
            idempotencyKey: `renewal-${c.order_item_id}`,
            templateData: {
              customerName: c.customer_name || undefined,
              productName: c.product_name,
              price: Number(c.price),
              expiryDate: expiry.toISOString().slice(0, 10),
              productUrl,
            },
          });
          if (r.ok) sent++;
        }
        return Response.json({ success: true, candidates: candidates.length, due, sent });
      },
    },
  },
});
