import React from 'react'
import {
  Body,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'
import { LuxuryFooter, LuxuryHeader, luxury } from './luxury'

interface Props {
  orderId?: string
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  paymentMethod?: string
  items?: { name: string; qty: number; price: number }[]
  total?: number
  proofUrl?: string
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US').format(Math.round(n)) + ' IQD'

const Email = ({
  orderId = '',
  customerName,
  customerPhone,
  customerEmail,
  paymentMethod,
  items = [],
  total,
  proofUrl,
}: Props) => (
  <Html lang="ar" dir="rtl">
    <Head />
    <Preview>طلب جديد في FPI STORE</Preview>
    <Body style={luxury.main}>
      <Container style={luxury.container}>
        <LuxuryHeader />
        <Text style={luxury.text}>
          🔔 وصل طلب جديد
          {orderId ? ` رقم #${orderId.slice(0, 8).toUpperCase()}` : ''}.
        </Text>

        <Section style={luxury.box}>
          <Text style={luxury.itemLine}>الاسم: {customerName || '—'}</Text>
          <Text style={luxury.itemLine}>الهاتف: {customerPhone || '—'}</Text>
          <Text style={luxury.itemLine}>الإيميل: {customerEmail || '—'}</Text>
          <Text style={luxury.itemLine}>طريقة الدفع: {paymentMethod || '—'}</Text>
        </Section>

        {items.length > 0 ? (
          <Section style={luxury.box}>
            <Text style={luxury.boxLabel}>المنتجات</Text>
            {items.map((i, idx) => (
              <Text key={idx} style={luxury.itemLine}>
                {i.name} × {i.qty} — {fmt(i.price * i.qty)}
              </Text>
            ))}
          </Section>
        ) : null}

        {typeof total === 'number' ? (
          <Text style={luxury.totalLine}>الإجمالي: {fmt(total)}</Text>
        ) : null}

        {proofUrl ? <Text style={luxury.itemLine}>إثبات الدفع: {proofUrl}</Text> : null}

        <Text style={luxury.muted}>إشعار داخلي من متجر FPI STORE</Text>
        <LuxuryFooter />
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'طلب جديد — FPI STORE',
  displayName: 'إشعار طلب جديد (إدارة)',
  to: 'netflxstor@gmail.com',
  previewData: {
    orderId: '0f3a19c2-1111-2222-3333-444455556666',
    customerName: 'أحمد',
    customerPhone: '07700000000',
    customerEmail: 'test@example.com',
    paymentMethod: 'زين كاش',
    items: [{ name: 'اشتراك Netflix', qty: 1, price: 15000 }],
    total: 15000,
  },
} satisfies TemplateEntry

