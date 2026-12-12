export type CheckoutAccess = "checking" | "allowed" | "blocked" | "error";

export function canProceedToPayment(state: CheckoutAccess, busy = false): boolean {
  return state === "allowed" && !busy;
}