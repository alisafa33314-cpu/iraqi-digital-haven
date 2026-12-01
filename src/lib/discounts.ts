import { cloud } from "./cloud-client";
import type { Database } from "@/integrations/supabase/types";
import { create } from "zustand";

export const useDiscount = create<{ code: string; setCode: (code: string) => void }>((set) => ({
  code: "", setCode: (code) => set({ code }),
}));

export type DiscountCode = Database["public"]["Tables"]["discount_codes"]["Row"];
export type DiscountQuote = { code: string | null; subtotal: number; discount_amount: number; tax: number; total: number };
export type DiscountItem = { product_id: string; quantity: number };

export function normalizeDiscountCode(code: string) { return code.replace(/\s+/g, " ").trim().toUpperCase(); }

export function discountError(message: string) {
  if (message.includes("discount_exhausted")) return "وصل كود الخصم إلى الحد الأقصى للاستخدام";
  if (message.includes("discount_not_applicable")) return "هذا الكود لا يشمل المنتجات في سلتك";
  if (message.includes("discount_invalid")) return "كود الخصم غير صالح أو متوقف";
  if (message.includes("checkout_total_changed")) return "تغيّر المبلغ، أعد تطبيق الكود وتحقق من مبلغ التحويل";
  return "تعذر التحقق من كود الخصم، حاول مجدداً";
}

export async function fetchDiscountQuote(code: string, items: DiscountItem[], methodId: string | null) {
  const { data, error } = await cloud.rpc("discount_quote", { _code: normalizeDiscountCode(code), _items: items, ...(methodId ? { _payment_method_id: methodId } : {}) });
  if (error) throw error;
  return data as unknown as DiscountQuote;
}