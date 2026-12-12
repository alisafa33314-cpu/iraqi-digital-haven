export type CheckoutAccess = "checking" | "allowed" | "blocked" | "error";

// Reuse only the immediately preceding cart check; submission always rechecks.
export const CHECKOUT_ACCESS_STALE_MS = 5_000;

export function canProceedToPayment(state: CheckoutAccess, busy = false): boolean {
  return state === "allowed" && !busy;
}