import { test } from "node:test";
import { strict as assert } from "node:assert";
import { adminOrderRecipients, orderPushContent } from "./order-push";

test("new-order alerts go only to admin devices, never to customers", () => {
  const devices = [
    { id: "admin-phone", user_id: "admin-1", is_admin: true },
    { id: "customer-phone", user_id: "customer-1", is_admin: false },
    { id: "guest-phone", user_id: null, is_admin: false },
    { id: "admin-browsing-as-customer", user_id: "admin-1", is_admin: false },
    { id: "former-admin", user_id: "ex-admin", is_admin: true },
    { id: "orphan", user_id: null, is_admin: true },
  ];
  assert.deepEqual(adminOrderRecipients(devices, ["admin-1"]).map((d) => d.id), ["admin-phone"]);
});

test("the alert names the product, total, payment method and order number and opens the admin panel", () => {
  const content = orderPushContent(
    { id: "daf37864-0000-4000-8000-000000000000", total: 7200, payment_method_name: "USDT" },
    [{ product_name: "نتفلكس شهر", quantity: 1 }, { product_name: "شاهد", quantity: 2 }],
  );
  assert.equal(content.title, "طلب جديد في FPI STORE 🛒");
  assert.equal(content.body, "نتفلكس شهر، شاهد × 2\nالمبلغ: 7,200 د.ع\nالدفع: USDT · #DAF37864");
  assert.equal(content.url, "/admin");
});
