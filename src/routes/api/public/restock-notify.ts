import { createFileRoute } from "@tanstack/react-router";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Called by the products restock trigger (X-Notify-Key) when a product
// becomes available again. Claims pending «أعلمني عند التوفر» requests
// (deduplicated in the DB) and enqueues the luxury back-in-stock email
// for each; requests whose enqueue fails are released for a later retry.
export const Route = createFileRoute("/api/public/restock-notify")({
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
        let productId = "";
        try {
          const body = await request.json();
          productId = String(body?.productId || "");
        } catch {
          return Response.json({ error: "invalid_json" }, { status: 400 });
        }
        if (!UUID_RE.test(productId)) {
          return Response.json({ error: "invalid_product_id" }, { status: 400 });
        }

        const { claimRestock, releaseRestock } = await import("@/lib/notify-rpc.server");
        const claim = await claimRestock(auth.notifyKey, productId);
        if (!claim) {
          return Response.json({ error: "claim_failed" }, { status: 502 });
        }
        if (!claim.product || claim.requests.length === 0) {
          return Response.json({ success: true, sent: 0 });
        }

        const { sendTemplateEmailInternal } = await import("@/lib/email/send-internal.server");
        const { productCanonical } = await import("@/lib/product-urls");
        const productUrl = productCanonical({
          id: claim.product.id,
          name: claim.product.name,
          description: claim.product.description || "",
          variantLabel: claim.product.variant_label,
        });

        let sent = 0;
        const failed: string[] = [];
        for (const req of claim.requests) {
          const r = await sendTemplateEmailInternal({
            notifyKey: auth.notifyKey,
            templateName: "back-in-stock",
            recipientEmail: req.email,
            idempotencyKey: `back-in-stock-${req.id}`,
            templateData: {
              productName: claim.product.name,
              price: Number(claim.product.price),
              productUrl,
            },
          });
          if (r.ok) sent++;
          else failed.push(req.id);
        }
        if (failed.length) await releaseRestock(auth.notifyKey, failed);
        return Response.json({ success: true, sent, released: failed.length });
      },
    },
  },
});
