// Pure helpers for customer WhatsApp order notifications (Green API).
// Kept dependency-free so phone normalization, message building and the
// dedupe decision are unit-testable without sending anything. The DB
// claim RPC (migration 20261224011700_customer_whatsapp.sql) is the real
// dedupe guard; these helpers mirror its rules.

export type CustomerWhatsAppEvent = "received" | "completed";

export const CUSTOMER_WHATSAPP_EVENTS: CustomerWhatsAppEvent[] = ["received", "completed"];

/**
 * Normalize an Iraqi mobile number for Green API chatId.
 * Accepts 07xxxxxxxxx, +9647xxxxxxxxx, 009647xxxxxxxxx and 9647xxxxxxxxx
 * (spaces/dashes ignored). Returns 9647xxxxxxxxx, or null when the number
 * is not a valid Iraqi mobile — the caller then skips sending instead of
 * messaging a wrong number.
 */
export function normalizeIraqiWhatsApp(raw: string | null | undefined): string | null {
  let d = String(raw || "").replace(/[^\d]/g, "");
  if (!d) return null;
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("0")) d = "964" + d.slice(1);
  return /^9647\d{9}$/.test(d) ? d : null;
}

export function isCustomerWhatsAppEvent(value: unknown): value is CustomerWhatsAppEvent {
  return value === "received" || value === "completed";
}

/** One dedupe slot per order per event, matching the DB primary key. */
export function customerWhatsAppDedupeKey(orderId: string, event: CustomerWhatsAppEvent): string {
  return `${orderId}:${event}`;
}

/**
 * Send only when this run won the DB claim. A lost claim means another
 * trigger/retry already sent (or is sending) the same event.
 */
export function shouldSendCustomerWhatsApp(claimed: boolean | null): boolean {
  return claimed === true;
}

export type CustomerWhatsAppOrder = {
  id: string;
  customer_name?: string | null;
  total?: number | string | null;
  status?: string | null;
};

export type CustomerWhatsAppItem = {
  product_name: string;
  quantity: number;
  unit_price?: number | string | null;
};

function fmtIQD(n: number): string {
  return new Intl.NumberFormat("en-US").format(Math.round(n)) + " د.ع";
}

function itemLines(items: CustomerWhatsAppItem[]): string {
  if (!items.length) return "—";
  return items
    .map((i) => {
      const qty = Math.max(1, Number(i.quantity) || 1);
      const price = Number(i.unit_price);
      const suffix = Number.isFinite(price) && price > 0 ? ` — ${fmtIQD(price * qty)}` : "";
      return `• ${i.product_name} × ${qty}${suffix}`;
    })
    .join("\n");
}

const ORDERS_URL = "https://www.fpistor.com/orders";

/**
 * Build the customer WhatsApp message for an order event.
 * The subscription password is deliberately NOT included: credentials stay
 * in «طلباتي» behind the customer's own account/device, where email and
 * password are tap-to-copy rows.
 */
export function buildCustomerWhatsAppMessage(opts: {
  event: CustomerWhatsAppEvent;
  order: CustomerWhatsAppOrder;
  items: CustomerWhatsAppItem[];
}): string {
  const name = String(opts.order.customer_name || "").trim() || "زبوننا العزيز";
  const orderNo = String(opts.order.id).slice(0, 8).toUpperCase();
  const total = Number(opts.order.total);
  const totalLine = Number.isFinite(total) && total > 0 ? `\n💰 الإجمالي: ${fmtIQD(total)}` : "";

  if (opts.event === "received") {
    return (
      `مرحباً ${name} 👋\n` +
      `✅ تم استلام طلبك من *FPI STORE*\n\n` +
      `🆔 رقم الطلب: #${orderNo}\n` +
      `🛒 المنتجات:\n${itemLines(opts.items)}${totalLine}\n\n` +
      `⏳ الحالة: قيد المراجعة، ودا نجهّز اشتراكك.\n` +
      `من يكمل طلبك توصلك رسالة ثانية هنا على الواتساب، وتكدر تتابع طلبك من قسم «طلباتي»:\n${ORDERS_URL}\n\n` +
      `إذا عندك سؤال، رد على هاي المحادثة.`
    );
  }

  return (
    `🎉 مبروك ${name}، اكتمل طلبك من *FPI STORE*\n\n` +
    `🆔 رقم الطلب: #${orderNo}\n` +
    `🛒 المنتجات:\n${itemLines(opts.items)}${totalLine}\n\n` +
    `✅ تم تسليم اشتراكك.\n` +
    `🔐 معلومات الاشتراك موجودة بقسم «طلباتي» بالموقع، اضغط على الإيميل أو الباسورد حتى ينسخ عندك:\n${ORDERS_URL}\n\n` +
    `شكراً لثقتك بـ FPI STORE 💛`
  );
}
