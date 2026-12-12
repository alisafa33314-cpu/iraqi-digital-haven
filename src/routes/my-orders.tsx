import { createFileRoute, redirect } from "@tanstack/react-router";
import { orderLinkSearch } from "@/lib/order-status-push";

// Order alerts open this address; the orders page itself lives at /orders.
export const Route = createFileRoute("/my-orders")({
  validateSearch: orderLinkSearch,
  beforeLoad: ({ search }) => {
    throw redirect({ to: "/orders", search });
  },
});
