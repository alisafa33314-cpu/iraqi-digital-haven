// What the customer is told at each order stage. Kept free of server code so it can be tested.

export const CUSTOMER_PUSH_STATUSES = ["pending", "processing", "completed"] as const;
export type CustomerPushStatus = (typeof CUSTOMER_PUSH_STATUSES)[number];

export const isCustomerPushStatus = (status: string): status is CustomerPushStatus =>
  (CUSTOMER_PUSH_STATUSES as readonly string[]).includes(status);

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The link a status alert opens: the customer's orders page, focused on that order. */
export const orderLink = (orderId: string) => `/my-orders?orderId=${orderId}`;

/** Reads the focused order from the page address; anything that is not an order id is ignored. */
export function orderLinkSearch(search: Record<string, unknown>): { orderId?: string } {
  const value = search["orderId"];
  return typeof value === "string" && UUID_RE.test(value) ? { orderId: value.toLowerCase() } : {};
}

/** Title, text and link of the alert for one stage; rejected and unknown stages send nothing. */
export function orderStatusPushContent(orderId: string, status: string, productNames: string[]) {
  if (!isCustomerPushStatus(status)) return null;
  const number = `#${orderId.slice(0, 8).toUpperCase()}`;
  const product = productNames.map((n) => n.trim()).filter(Boolean).join("، ").slice(0, 200) || "طلبك";
  const text = {
    pending: { title: `تم استلام طلبك ${number} ⏳`, body: `طلبك (${product}) قيد التنفيذ والمراجعة حالياً.` },
    processing: { title: `جاري تجهيز طلبك ${number} ⚙️`, body: `نعمل الآن على تجهيز اشتراكك (${product}) وسيصلك قريباً.` },
    completed: { title: `تم إكمال طلبك ${number} بنجاح ✅`, body: `اشتراكك (${product}) جاهز الآن! اضغط هنا لعرض معلومات الاشتراك.` },
  }[status];
  return { id: `order-${orderId}-${status}`, ...text, url: orderLink(orderId), image: null };
}
