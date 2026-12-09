export function canRejectOrder(status: string): boolean {
  return status === "pending" || status === "processing";
}

export function rejectionReason(reason: string): string | null {
  return reason.trim() || null;
}