import { createFileRoute } from '@tanstack/react-router'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Called by the store database when an order is created. Alerts admin devices only.
export const Route = createFileRoute('/api/public/new-order-push')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isTrustedNotifyCaller } = await import('@/lib/notify-auth.server')
        if (!(await isTrustedNotifyCaller(request))) {
          const { forwardNotifyToLegacy } = await import('@/lib/notify-proxy.server')
          return forwardNotifyToLegacy(request, '/api/public/new-order-push')
        }
        let orderId = ''
        try {
          const body = (await request.json()) as { orderId?: unknown }
          orderId = String(body?.orderId || '')
        } catch {
          return Response.json({ error: 'invalid_json' }, { status: 400 })
        }
        if (!UUID_RE.test(orderId)) return Response.json({ error: 'invalid_order_id' }, { status: 400 })
        try {
          const { sendOrderPushToAdmins } = await import('@/lib/push.server')
          const result = await sendOrderPushToAdmins(orderId)
          return Response.json(result, { status: result.ok ? 200 : 409 })
        } catch (e) {
          console.error('[push] order alert failed:', e instanceof Error ? e.message : 'unknown')
          return Response.json({ ok: false, reason: 'send_failed' }, { status: 502 })
        }
      },
    },
  },
})
