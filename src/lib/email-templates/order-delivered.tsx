import React from 'react'
import {
  Body,
  Container,
  Head,
  Hr,
  Html,
  Img,
  Preview,
  Section,
  Text,
} from '@react-email/components'
import type { TemplateEntry } from './registry'
import { LuxuryFooter, LuxuryHeader, goldBorder, goldBright, ink, luxury } from './luxury'
import { z } from 'zod'

const accountSchema = z.object({
  product_name: z.string().optional(),
  email: z.string().optional(),
  password: z.string().optional(),
  profile: z.string().optional(),
  details: z.string().optional(),
})

function readAccounts(value: unknown) {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry) => {
    const parsed = accountSchema.safeParse(entry)
    return parsed.success ? [parsed.data] : []
  }).filter((entry) => entry.email || entry.password || entry.profile || entry.details)
}

interface Activation {
  name: string
  steps?: string
  images?: string[]
}

interface Props {
  orderId?: string
  customerName?: string
  subscriptionInfo?: string
  deliveredAccounts?: unknown
  images?: string[]
  items?: { name: string; qty: number; price: number }[]
  total?: number
  activations?: Activation[]
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-US').format(Math.round(n)) + ' IQD'

const Email = ({
  orderId = '',
  customerName,
  subscriptionInfo,
  deliveredAccounts,
  images = [],
  items = [],
  total,
  activations = [],
}: Props) => {
  const accounts = readAccounts(deliveredAccounts)
  return (
  <Html lang="ar" dir="rtl">
    <Head>
      <meta name="color-scheme" content="dark" />
      <meta name="supported-color-schemes" content="dark" />
    </Head>
    <Preview>تفاصيل اشتراكك من FPI STORE جاهزة</Preview>
    <Body style={main}>
      <Container style={container}>
        <LuxuryHeader />
        <Text style={text}>
          {customerName ? `مرحباً ${customerName}،` : 'مرحباً،'}
        </Text>
        <Text style={text}>
          تم تسليم طلبك{orderId ? ` رقم #${orderId.slice(0, 8).toUpperCase()}` : ''} بنجاح 🎉
          تجد أدناه تفاصيل اشتراكك.
        </Text>

        {accounts.length > 0 ? accounts.map((account, index) => (
          <Section key={index} style={box}>
            <Text style={accountTitle}>{account.product_name || 'معلومات الاشتراك'}</Text>
            {account.email ? <AccountField label="الإيميل" value={account.email} ltr /> : null}
            {account.password ? <AccountField label="كلمة المرور" value={account.password} ltr /> : null}
            {account.profile ? <AccountField label="البروفايل" value={account.profile} /> : null}
            {!account.email && !account.password && !account.profile && account.details ? (
              <Text style={code}>{account.details}</Text>
            ) : null}
          </Section>
        )) : subscriptionInfo ? (
          <Section style={box}>
            <Text style={boxLabel}>معلومات الاشتراك</Text>
            <Text style={code}>{subscriptionInfo}</Text>
          </Section>
        ) : null}

        {images.map((url) => (
          <Img key={url} src={url} alt="تفاصيل الاشتراك" style={img} />
        ))}

        {items.length > 0 ? (
          <Section>
            <Hr style={hr} />
            <Text style={boxLabel}>المنتجات</Text>
            {items.map((i, idx) => (
              <Text key={idx} style={itemLine}>
                {i.name} × {i.qty} — {fmt(i.price * i.qty)}
              </Text>
            ))}
            {typeof total === 'number' ? (
              <Text style={totalLine}>الإجمالي: {fmt(total)}</Text>
            ) : null}
          </Section>
        ) : null}

        {activations.length > 0 ? (
          <Section>
            <Hr style={hr} />
            <Text style={sectionTitle}>خطوات التفعيل والصور</Text>
            {activations.map((a, idx) => (
              <Section key={idx}>
                <Text style={itemLine}>
                  <b>{a.name}</b>
                </Text>
                {a.steps ? <Text style={stepsText}>{a.steps}</Text> : null}
                {(a.images || []).map((url) => (
                  <Img key={url} src={url} alt={`خطوات تفعيل ${a.name}`} style={img} />
                ))}
              </Section>
            ))}
          </Section>
        ) : null}

        <Text style={muted}>
          يمكنك الاطلاع على تفاصيل طلباتك في أي وقت من قسم «طلباتي» في الموقع.
        </Text>
        <LuxuryFooter />
      </Container>
    </Body>
  </Html>
  )
}

function AccountField({ label, value, ltr = false }: { label: string; value: string; ltr?: boolean }) {
  return <Section style={field}>
    <Text style={boxLabel}>{label}</Text>
    <Text dir={ltr ? 'ltr' : 'auto'} style={{ ...code, textAlign: ltr ? 'left' : 'right' }}>{value}</Text>
  </Section>
}

export const template = {
  component: Email,
  subject: 'تفاصيل اشتراكك — FPI STORE',
  displayName: 'تسليم الطلب',
  previewData: {
    orderId: '9f1c2ab4-0000-0000-0000-000000000000',
    customerName: 'أحمد',
    deliveredAccounts: [{ product_name: 'اشتراك Netflix شهر', email: 'demo@example.com', password: 'Example-1234', profile: 'البروفايل الرابع' }],
    images: [],
    items: [{ name: 'اشتراك Netflix شهر', qty: 1, price: 15000 }],
    total: 15000,
    activations: [
      {
        name: 'اشتراك Netflix شهر',
        steps: '1. افتح تطبيق Netflix\n2. اضغط تسجيل الدخول\n3. أدخل البريد وكلمة المرور المرسلة أعلاه',
        images: [],
      },
    ],
  },
} satisfies TemplateEntry

const main = luxury.main
const container = luxury.container

const text = luxury.text
const box = luxury.box
const accountTitle = { fontSize: '16px', fontWeight: 'bold' as const, color: goldBright, margin: '0 0 12px', textAlign: 'right' as const }
const field = { padding: '10px 0', borderTop: `1px solid ${goldBorder}` }
const boxLabel = luxury.boxLabel
const code = {
  fontSize: '16px',
  fontWeight: 'bold' as const,
  color: ink,
  margin: 0,
  overflowWrap: 'anywhere' as const,
  whiteSpace: 'pre-wrap' as const,
  lineHeight: '1.8',
  textAlign: 'right' as const,
}
const img = { width: '100%', borderRadius: '12px', margin: '10px 0', border: `1px solid ${goldBorder}` }
const itemLine = luxury.itemLine
const totalLine = luxury.totalLine
const hr = luxury.hr
const muted = luxury.muted

export default Email

const sectionTitle = luxury.sectionTitle
const stepsText = {
  fontSize: '14px',
  color: ink,
  whiteSpace: 'pre-wrap' as const,
  lineHeight: '1.9',
  textAlign: 'right' as const,
  backgroundColor: '#141109',
  border: `1px solid ${goldBorder}`,
  borderRadius: '14px',
  padding: '12px',
}
