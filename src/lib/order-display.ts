export const COMPLETED_ORDER_OPEN_MS = 10 * 60 * 1000;

export function completedOrderCollapseDelay(status: string): number | null {
  return status === "completed" ? COMPLETED_ORDER_OPEN_MS : null;
}