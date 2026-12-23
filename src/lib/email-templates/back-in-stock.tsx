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
  productName?: string;
  price?: number;
  productUrl?: string;
}

const fmt = (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n)) + " IQD";

const Email = ({ productName = "", price, productUrl = "https://fpistor.com" }: Props) => (
  <Html lang="ar" dir="rtl">
    <Head>
      <meta name="color-scheme" content="dark" />
      <meta name="supported-color-schemes" content="dark" />
    </Head>
    <Preview>رجع المنتج اللي كنت تنتظره إلى متجر FPI STORE</Preview>
    <Body style={luxury.main}>
      <Container style={luxury.container}>
        <LuxuryHeader />
        <Text style={luxury.text}>مرحباً،</Text>
        <Text style={luxury.text}>خبر حلو 🎉 المنتج اللي طلبت نعلمك عنه رجع متوفر بالمتجر:</Text>

        <Section style={luxury.box}>
          <Text style={luxury.boxLabel}>رجع إلى المخزون</Text>
          <Text style={luxury.itemLine}>{productName}</Text>
          {typeof price === "number" ? (
            <Text style={luxury.totalLine}>السعر: {fmt(price)}</Text>
          ) : null}
        </Section>

        <Text style={luxury.text}>الكمية ممكن تخلص بسرعة، اطلبه هسه قبل ما ينفد مرة ثانية.</Text>

        <Section style={{ textAlign: "center", margin: "28px 0 8px" }}>
          <Button href={productUrl} style={luxury.button}>
            اطلب الآن
          </Button>
        </Section>

        <LuxuryFooter />
      </Container>
    </Body>
  </Html>
);

export const template = {
  component: Email,
  subject: "رجع المنتج اللي تنتظره — FPI STORE",
  displayName: "رجوع المنتج للمخزون",
  previewData: {
    productName: "نتفلكس شهر — جهاز واحد 4K",
    price: 8000,
    productUrl: "https://fpistor.com",
  },
} satisfies TemplateEntry;

export default Email;
