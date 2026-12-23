import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/public/order-email')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { isChannelEnabled } = await import('@/lib/notify-settings.server')
        if (!(await isChannelEnabled('notify_customer_email'))) {
          return Response.json({ success: false, reason: 'channel_disabled' })
        }
        const { sendTemplateEmailInternal } = await import('@/lib/email/send-internal.server')
        const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
        const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
        if (!supabaseUrl || !serviceKey) {
          return Response.json({ error: 'server_configuration_error' }, { status: 500 })
        }

        let code: string, orderId: string
        try {
          const body = await request.json()
          code = String(body.code || '')
          orderId = String(body.orderId || '')
        } catch {
          return Response.json({ error: 'invalid_json' }, { status: 400 })
        }
        if (!code || !orderId) {
          return Response.json({ error: 'missing_fields' }, { status: 400 })
        }

        const { supabaseAdmin } = await import('@/integrations/supabase/client.server')
        const supabase = supabaseAdmin as any

        // Authorize: admin code must match the stored hash
        const { error: authError } = await supabase.rpc('admin_check_code' as any, { _code: code })
        if (authError) return Response.json({ error: 'unauthorized' }, { status: 401 })

        const { data: order, error: orderError } = await supabase
          .from('orders')
          .select(
            'id, customer_name, customer_email, total, status, subscription_info, delivered_accounts, subscription_image_urls, subscription_image_url',
          )
          .eq('id', orderId)
          .maybeSingle()

        if (orderError || !order) return Response.json({ error: 'order_not_found' }, { status: 404 })
        if (order.status !== 'completed') {
          return Response.json({ error: 'order_not_completed' }, { status: 400 })
        }
        if (!order.customer_email) {
          return Response.json({ success: false, reason: 'no_email' })
        }

        const { data: items } = await supabase
          .from('order_items')
          .select('product_id, product_name, quantity, unit_price')
          .eq('order_id', orderId)

        const images =
          (order.subscription_image_urls && order.subscription_image_urls.length > 0
            ? order.subscription_image_urls
            : order.subscription_image_url
              ? [order.subscription_image_url]
              : []) ?? []

        const productIds = Array.from(
          new Set(((items || []) as any[]).map((i) => i.product_id).filter(Boolean)),
        )
        let activations: { name: string; steps: string; images: string[] }[] = []
        if (productIds.length > 0) {
          const { data: prods } = await supabase
            .from('products')
            .select('id, name, activation_instructions, activation_images')
            .in('id', productIds as string[])
          activations = ((prods || []) as any[])
            .map((p) => ({
              name: p.name as string,
              steps: (p.activation_instructions || '') as string,
              images: (Array.isArray(p.activation_images) ? p.activation_images : []) as string[],
            }))
            .filter((a) => a.steps || a.images.length > 0)
        }

        const result = await sendTemplateEmailInternal({
          templateName: 'order-delivered',
          recipientEmail: order.customer_email,
          idempotencyKey: `order-delivered-${orderId}`,
          templateData: {
            orderId: order.id,
            customerName: order.customer_name,
            subscriptionInfo: order.subscription_info || '',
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
        })

        if (!result.ok) return Response.json({ success: false, reason: result.error }, { status: 502 })
        return Response.json({ success: true })
      },
    },
  },
})
