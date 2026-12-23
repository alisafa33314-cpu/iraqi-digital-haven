import React from "react";
import {
  Body,
  Button,
  Container,
  Head,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { TemplateEntry } from "./registry";
import { LuxuryFooter, LuxuryHeader, luxury } from "./luxury";

interface Props {
  customerName?: string;
  productName?: string;
  price?: number;
  expiryDate?: string;
  productUrl?: string;
}

const fmt = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n)) + " IQD";

const Email = ({
  customerName,
  productName = "",
  price,
  expiryDate = "",
  productUrl = "https://fpistor.com",
}: Props) => (
  <Html lang="ar" dir="rtl">
    <Head>
      <meta name="color-scheme" content="dark" />
      <meta name="supported-color-schemes" content="dark" />
    </Head>
    <Preview>اشتراكك قرب ينتهي — جدّده حتى ما ينقطع عنك</Preview>
    <Body style={luxury.main}>
      <Container style={luxury.container}>
        <LuxuryHeader />
        <Text style={luxury.text}>{customerName ? `مرحباً ${customerName}،` : "مرحباً،"}</Text>
        <Text style={luxury.text}>
          اشتراكك قرب ينتهي ⏳ جدّده هسه حتى تستمر المشاهدة بدون انقطاع.
        </Text>

        <Section style={luxury.box}>
          <Text style={luxury.boxLabel}>اشتراكك الحالي</Text>
          <Text style={luxury.itemLine}>{productName}</Text>
          {expiryDate ? <Text style={luxury.itemLine}>ينتهي بتاريخ: {expiryDate}</Text> : null}
          {typeof price === "number" ? (
            <Text style={luxury.totalLine}>سعر التجديد: {fmt(price)}</Text>
          ) : null}
        </Section>

        <Section style={{ textAlign: "center", margin: "28px 0 8px" }}>
          <Button href={productUrl} style={luxury.button}>
            جدّد اشتراكك الآن
          </Button>
        </Section>

        <Text style={luxury.muted}>إذا جدّدت من مكان ثاني أو ما تريد تجدد، تجاهل هذا الإيميل.</Text>

        <LuxuryFooter />
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: "اشتراكك قرب ينتهي — جدّده من FPI STORE",
  displayName: "تذكير تجديد الاشتراك",
  previewData: {
    customerName: "أحمد",
    productName: "نتفلكس شهر — جهاز واحد 4K",
    price: 8000,
    expiryDate: "2026-12-31",
    productUrl: "https://fpistor.com",
  },
} satisfies TemplateEntry;

export default Email;
