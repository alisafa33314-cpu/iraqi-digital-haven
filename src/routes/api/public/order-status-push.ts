import { createFileRoute } from '@tanstack/react-router'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Called by the store database when an order is created or its stage changes.
// Alerts only the devices of the customer who owns that order.
export const Route = createFileRoute('/api/public/order-status-push')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isTrustedNotifyCaller } = await import('@/lib/notify-auth.server')
        if (!(await isTrustedNotifyCaller(request))) {
          const { forwardNotifyToLegacy } = await import('@/lib/notify-proxy.server')
          return forwardNotifyToLegacy(request, '/api/public/order-status-push')
        }
        let orderId = ''
        let status = ''
        try {
          const body = (await request.json()) as { orderId?: unknown; status?: unknown }
          orderId = String(body?.orderId || '')
          status = String(body?.status || '')
        } catch {
          return Response.json({ error: 'invalid_json' }, { status: 400 })
        }
        if (!UUID_RE.test(orderId)) return Response.json({ error: 'invalid_order_id' }, { status: 400 })
        try {
          const { sendOrderStatusPush } = await import('@/lib/push.server')
          const result = await sendOrderStatusPush(orderId, status)
          return Response.json(result, { status: result.ok ? 200 : 409 })
        } catch (e) {
          console.error('[push] order status alert failed:', e instanceof Error ? e.message : 'unknown')
          return Response.json({ ok: false, reason: 'send_failed' }, { status: 502 })
        }
      },
    },
  },
})
