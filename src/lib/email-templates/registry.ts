import type { ComponentType } from 'react'
import { template as orderDeliveredTemplate } from './order-delivered'
import { template as newOrderAdminTemplate } from './new-order-admin'
import { template as orderReceivedTemplate } from './order-received'
import { template as backInStockTemplate } from './back-in-stock'
import { template as renewalReminderTemplate } from './renewal-reminder'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'order-delivered': orderDeliveredTemplate,
  'new-order-admin': newOrderAdminTemplate,
  'order-received': orderReceivedTemplate,
  'back-in-stock': backInStockTemplate,
  'renewal-reminder': renewalReminderTemplate,
}
