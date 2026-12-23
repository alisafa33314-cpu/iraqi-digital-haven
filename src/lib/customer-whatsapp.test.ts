import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildCustomerWhatsAppMessage,
  customerWhatsAppDedupeKey,
  isCustomerWhatsAppEvent,
  normalizeIraqiWhatsApp,
  shouldSendCustomerWhatsApp,
} from "./customer-whatsapp.ts";

test("Iraqi numbers normalize to 9647xxxxxxxxx from every common format", () => {
  for (const raw of [
    "07770586502",
    "0777 058 6502",
    "+9647770586502",
    "009647770586502",
    "9647770586502",
    "0777-058-6502",
  ]) {
    assert.equal(normalizeIraqiWhatsApp(raw), "9647770586502", raw);
  }
});

test("invalid or non-Iraqi-mobile numbers are skipped, never guessed", () => {
  for (const raw of ["", "123", "0777058650", "077705865021", "06512345678", "+14155552671"]) {
    assert.equal(normalizeIraqiWhatsApp(raw), null, raw);
  }
  assert.equal(normalizeIraqiWhatsApp(null), null);
  assert.equal(normalizeIraqiWhatsApp(undefined), null);
});

test("only the two order events are accepted", () => {
  assert.equal(isCustomerWhatsAppEvent("received"), true);
  assert.equal(isCustomerWhatsAppEvent("completed"), true);
  assert.equal(isCustomerWhatsAppEvent("cancelled"), false);
  assert.equal(isCustomerWhatsAppEvent(undefined), false);
});

test("dedupe: one slot per order per event, send only on a won claim", () => {
  assert.notEqual(
    customerWhatsAppDedupeKey("order-1", "received"),
    customerWhatsAppDedupeKey("order-1", "completed"),
  );
  assert.equal(shouldSendCustomerWhatsApp(true), true);
  assert.equal(shouldSendCustomerWhatsApp(false), false);
  assert.equal(shouldSendCustomerWhatsApp(null), false);
});

const order = { id: "dd8808d3-0000-4000-8000-000000000000", customer_name: "علي", total: 8000 };
const items = [{ product_name: "نتفلكس شهر جهاز واحد", quantity: 1, unit_price: 8000 }];

test("received message greets the customer with order number, items, total and orders link", () => {
  const msg = buildCustomerWhatsAppMessage({ event: "received", order, items });
  assert.match(msg, /مرحباً علي/);
  assert.match(msg, /تم استلام طلبك/);
  assert.match(msg, /#DD8808D3/);
  assert.match(msg, /نتفلكس شهر جهاز واحد × 1 — 8,000 د\.ع/);
  assert.match(msg, /الإجمالي: 8,000 د\.ع/);
  assert.match(msg, /https:\/\/www\.fpistor\.com\/orders/);
});

test("completed message points to My Orders and never carries a password", () => {
  const msg = buildCustomerWhatsAppMessage({ event: "completed", order, items });
  assert.match(msg, /اكتمل طلبك/);
  assert.match(msg, /تم تسليم اشتراكك/);
  assert.match(msg, /طلباتي/);
  assert.match(msg, /اضغط على الإيميل أو الباسورد حتى ينسخ/);
  assert.doesNotMatch(msg, /Sample-1234|password\s*[:=]/i);
});
