import { createFileRoute } from '@tanstack/react-router'

const ADMIN_EMAIL = 'netflxstor@gmail.com'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const Route = createFileRoute('/api/public/new-order-email')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const fallback = request.clone()
        const { checkNotifyCaller } = await import('@/lib/notify-auth.server')
        const auth = await checkNotifyCaller(request)
        if (!auth.ok) {
          const { forwardNotifyToLegacy } = await import('@/lib/notify-proxy.server')
          return forwardNotifyToLegacy(request, '/api/public/new-order-email', auth.reason)
        }
        const forward = async (reason: string) => {
          const { forwardNotifyToLegacy } = await import('@/lib/notify-proxy.server')
          return forwardNotifyToLegacy(fallback, '/api/public/new-order-email', reason)
        }
        const { isChannelEnabled } = await import('@/lib/notify-settings.server')
        const { sendTemplateEmailInternal } = await import('@/lib/email/send-internal.server')
        const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        if (!supabaseUrl || !serviceKey) {
          return Response.json({ error: 'server_configuration_error' }, { status: 500 })
        }

        let orderId = ''
        try {
          const body = await request.json()
          orderId = String(body?.orderId || '')
        } catch {
          return Response.json({ error: 'invalid_json' }, { status: 400 })
        }
        if (!UUID_RE.test(orderId)) {
          return Response.json({ error: 'invalid_order_id' }, { status: 400 })
        }

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
        const supabase = supabaseAdmin as any

        // The order must already exist in the database (inserted at checkout).
        const { data: order, error } = await supabase
          .from('orders')
          .select(
            'id, customer_name, customer_phone, customer_email, total, payment_method_name, payment_proof_url, created_at',
          )
          .eq('id', orderId)
          .maybeSingle()

        if (error || !order) return forward('local_order_read_failed')

        // Only notify for freshly created orders (guards against replay).
        if (Date.now() - new Date(order.created_at).getTime() > 15 * 60 * 1000) {
          return Response.json({ success: false, reason: 'order_too_old' }, { status: 400 })
        }

        const { data: items } = await supabase
          .from('order_items')
          .select('product_name, quantity, unit_price')
          .eq('order_id', orderId)

        const itemList = (items || []).map((i: any) => ({
          name: i.product_name,
          qty: i.quantity,
          price: Number(i.unit_price),
        }))

        // Customer confirmation: "we received your order" + order-status button.
        const customerEmail = String(order.customer_email || '').trim()
        let customerSent = false
        if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
          const r = await sendTemplateEmailInternal({
            templateName: 'order-received',
            recipientEmail: customerEmail,
            idempotencyKey: `order-received-${orderId}`,
            templateData: {
              orderId: order.id,
              customerName: order.customer_name,
              items: itemList,
              total: Number(order.total),
              ordersUrl: 'https://fpistor.com/orders',
            },
          })
          customerSent = r.ok
        }

        if (!(await isChannelEnabled('notify_admin_email'))) {
          return Response.json({ success: true, customerSent, admin: 'channel_disabled' })
        }

        // Payment proofs are stored as private paths; sign a short-lived link for the admin email.
        let proofUrl = String(order.payment_proof_url || '').trim()
        if (proofUrl && !/^https?:\/\//i.test(proofUrl)) {
          const objectPath = proofUrl.replace(/^\/+/, '').replace(/^shop-assets\//, '')
          const { data: signed } = await supabase.storage
            .from('shop-assets')
            .createSignedUrl(objectPath, 60 * 60 * 24 * 7)
          proofUrl = signed?.signedUrl || ''
        }

        const result = await sendTemplateEmailInternal({
          templateName: 'new-order-admin',
          recipientEmail: ADMIN_EMAIL,
          idempotencyKey: `new-order-${orderId}`,
          templateData: {
            orderId: order.id,
            customerName: order.customer_name,
            customerPhone: order.customer_phone,
            customerEmail: order.customer_email || '',
            paymentMethod: order.payment_method_name || '',
            proofUrl,
            total: Number(order.total),
            items: (items || []).map((i: any) => ({
              name: i.product_name,
              qty: i.quantity,
              price: Number(i.unit_price),
            })),
          },
        })

        if (!result.ok) return forward('local_send_failed')
        return Response.json({ success: true })
      },
    },
  },
})
