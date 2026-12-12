export type WalletLot = { remaining: number; expires_at: string | null };
export type WalletTransaction = { id: string; amount: number; kind: "topup" | "purchase" | "refund" | "withdraw"; created_at: string };
export type Wallet = { balance: number; lots: WalletLot[]; transactions: WalletTransaction[] };

/** Checkout's payment choice for paying from the account balance. */
export const WALLET_METHOD_ID = "wallet";

export function normalizeWalletCode(code: string) { return code.replace(/\s+/g, "").toUpperCase(); }

/** The fixed deadline also prevents redeeming an unused creation-based code. */
export function walletCodeExpired(expiresAt: string | null, now = Date.now()): boolean {
  return expiresAt !== null && Date.parse(expiresAt) <= now;
}

/** Whether no external payment is needed. */
export function walletCovers(balance: number | null | undefined, total: number): boolean {
  return typeof balance === "number" && Number.isFinite(total) && total >= 0 && balance >= total;
}

/** Apply only available balance, never more than the order total. */
export function walletPayment(balance: number | null | undefined, total: number) {
  const due = Number.isFinite(total) ? Math.max(0, total) : 0;
  const available = typeof balance === "number" && Number.isFinite(balance) ? Math.max(0, balance) : 0;
  const applied = Math.min(available, due);
  return { applied, remaining: due - applied };
}

/** Balance lifetime in days: empty means it never expires; undefined means the input is not valid. */
export function parseValidDays(input: string): number | null | undefined {
  const value = input.trim();
  if (value === "") return null;
  if (!/^\d+$/.test(value)) return undefined;
  const days = Number(value);
  return days >= 1 && days <= 3650 ? days : undefined;
}

export const WALLET_KIND_LABEL: Record<WalletTransaction["kind"], string> = {
  topup: "تعبئة رصيد",
  purchase: "دفع طلب",
  refund: "استرجاع طلب مرفوض",
  withdraw: "سحب من المتجر",
};

export function walletError(message: string) {
  if (message.includes("wallet_code_expired")) return "انتهت صلاحية كود التعبئة";
  if (message.includes("wallet_code_used")) return "هذا الكود مستخدم من قبل";
  if (message.includes("wallet_code_invalid")) return "كود التعبئة غير صحيح";
  if (message.includes("wallet_balance_changed")) return "تغيّر رصيدك، راجع المبلغ المتبقي وحاول مجدداً";
  if (message.includes("wallet_insufficient")) return "رصيدك لا يكفي لهذا الطلب";
  if (message.includes("not_authenticated")) return "سجّل الدخول أولاً";
  return "تعذر تنفيذ العملية، حاول مجدداً";
}
