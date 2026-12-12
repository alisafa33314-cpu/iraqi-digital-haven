import { test } from "node:test";
import { strict as assert } from "node:assert";
import { orderLinkSearch, orderStatusPushContent } from "./order-status-push";

const ID = "daf37864-0000-4000-8000-000000000000";

test("each order stage sends the customer its own title and text", () => {
  assert.deepEqual(
    [orderStatusPushContent(ID, "pending", ["نتفلكس شهر"]), orderStatusPushContent(ID, "processing", ["نتفلكس شهر"]), orderStatusPushContent(ID, "completed", ["نتفلكس شهر"])]
      .map((c) => [c?.title, c?.body]),
    [
      ["تم استلام طلبك #DAF37864 ⏳", "طلبك (نتفلكس شهر) قيد التنفيذ والمراجعة حالياً."],
      ["جاري تجهيز طلبك #DAF37864 ⚙️", "نعمل الآن على تجهيز اشتراكك (نتفلكس شهر) وسيصلك قريباً."],
      ["تم إكمال طلبك #DAF37864 بنجاح ✅", "اشتراكك (نتفلكس شهر) جاهز الآن! اضغط هنا لعرض معلومات الاشتراك."],
    ],
  );
});

test("tapping the alert opens that order on the customer's orders page", () => {
  assert.equal(orderStatusPushContent(ID, "completed", ["شاهد"])?.url, `/my-orders?orderId=${ID}`);
  assert.deepEqual(orderLinkSearch({ orderId: ID }), { orderId: ID });
  assert.deepEqual(orderLinkSearch({ orderId: "not-an-order" }), {});
});

test("rejected orders send no stage alert", () => {
  assert.equal(orderStatusPushContent(ID, "cancelled", ["شاهد"]), null);
});
