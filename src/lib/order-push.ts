// Rules for the admin-only "new order" alert. Kept free of server code so they can be tested.

export type OrderPushDevice = { user_id: string | null; is_admin: boolean };

/** New-order alerts go only to devices an admin enabled, and only while that account is still an admin. */
export function adminOrderRecipients<T extends OrderPushDevice>(devices: T[], adminUserIds: string[]): T[] {
  const admins = new Set(adminUserIds);
  return devices.filter((d) => d.is_admin && d.user_id !== null && admins.has(d.user_id));
}

export type OrderPushOrder = { id: string; total: number | string; payment_method_name: string | null };
export type OrderPushItem = { product_name: string; quantity: number };

export const ORDER_PUSH_TITLE = "طلب جديد في FPI STORE 🛒";

/** What the admin sees: products, total, payment method and order number; tapping opens the admin panel. */
export function orderPushContent(order: OrderPushOrder, items: OrderPushItem[]) {
  const products = items.map((i) => (i.quantity > 1 ? `${i.product_name} × ${i.quantity}` : i.product_name)).join("، ");
  const total = `${Number(order.total).toLocaleString("en-US")} د.ع`;
  const number = `#${order.id.slice(0, 8).toUpperCase()}`;
  const lines = [products, `المبلغ: ${total}`, `الدفع: ${order.payment_method_name?.trim() || "—"} · ${number}`];
  return {
    id: `order-${order.id}`,
    title: ORDER_PUSH_TITLE,
    body: lines.filter(Boolean).join("\n").slice(0, 400),
    url: "/admin",
    image: null,
  };
}
