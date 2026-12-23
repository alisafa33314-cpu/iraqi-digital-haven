import React from 'react'
import { Body, Button, Container, Head, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'
import { LuxuryFooter, LuxuryHeader, luxury } from './luxury'

interface Props {
  orderId?: string
  customerName?: string
  items?: { name: string; qty: number; price: number }[]
  total?: number
  ordersUrl?: string
}

const fmt = (n: number) => new Intl.NumberFormat('en-US').format(Math.round(n)) + ' IQD'

const Email = ({ orderId = '', customerName, items = [], total, ordersUrl = 'https://fpistor.com/orders' }: Props) => (
  <Html lang="ar" dir="rtl">
    <Head>
      <meta name="color-scheme" content="dark" />
      <meta name="supported-color-schemes" content="dark" />
    </Head>
    <Preview>تم استلام طلبك وسيتم إكماله بأسرع وقت</Preview>
    <Body style={luxury.main}>
      <Container style={luxury.container}>
        <LuxuryHeader />
        <Text style={luxury.text}>{customerName ? `مرحباً ${customerName}،` : 'مرحباً،'}</Text>
        <Text style={luxury.text}>
          تم استلام طلبك{orderId ? ` رقم #${orderId.slice(0, 8).toUpperCase()}` : ''} ✅
          <br />
          سيتم إكماله بأسرع وقت، الرجاء الانتظار.
        </Text>

        {items.length > 0 ? (
          <Section style={luxury.box}>
            <Text style={luxury.boxLabel}>تفاصيل الطلب</Text>
            {items.map((i, idx) => (
              <Text key={idx} style={luxury.itemLine}>{i.name} × {i.qty} — {fmt(i.price * i.qty)}</Text>
            ))}
            {typeof total === 'number' ? <Text style={luxury.totalLine}>الإجمالي: {fmt(total)}</Text> : null}
          </Section>
        ) : null}

        <Section style={{ textAlign: 'center', margin: '28px 0 8px' }}>
          <Button href={ordersUrl} style={luxury.button}>حالة الطلب</Button>
        </Section>

        <LuxuryFooter />
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: Email,
  subject: 'تم استلام طلبك — FPI STORE',
  displayName: 'تأكيد استلام الطلب',
  previewData: {
    orderId: '9f1c2ab4-0000-0000-0000-000000000000',
    customerName: 'أحمد',
    items: [{ name: 'اشتراك Netflix شهر', qty: 1, price: 15000 }],
    total: 15000,
  },
} satisfies TemplateEntry

export default Email
