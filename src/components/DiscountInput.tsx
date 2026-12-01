import { useEffect, useState, useRef } from "react";
import { X, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCart } from "@/lib/cart";
import { useDiscount, fetchDiscountQuote, discountError, normalizeDiscountCode } from "@/lib/discounts";
import { t, useLanguage } from "@/lib/i18n";
import { formatIQD } from "@/lib/data";

export function DiscountInput({ methodId = null, onQuote }: { methodId?: string | null; onQuote?: (quote: import("@/lib/discounts").DiscountQuote | null) => void }) {
  useLanguage();
  const items = useCart((s) => s.items);
  const code = useDiscount((s) => s.code);
  const setCode = useDiscount((s) => s.setCode);
  const [input, setInput] = useState(code);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [amount, setAmount] = useState(0);
  const requestId = useRef(0);
  const cartKey = JSON.stringify(items.map((i) => ({ product_id: i.product.id, quantity: i.qty })));

  useEffect(() => {
    let alive = true;
    const request = ++requestId.current;
    onQuote?.(null);
    setAmount(0);
    if (!code) { setBusy(false); return; }
    setInput(code);
    setBusy(true);
    fetchDiscountQuote(code, JSON.parse(cartKey), methodId).then((quote) => {
      if (!alive || request !== requestId.current) return;
      setAmount(quote.discount_amount); setError(""); onQuote?.(quote);
    }).catch((err: { message: string }) => {
      if (alive && request === requestId.current) { setError(discountError(err.message)); setCode(""); }
    }).finally(() => { if (alive && request === requestId.current) setBusy(false); });
    return () => { alive = false; requestId.current++; };
  }, [code, cartKey, methodId, onQuote, setCode]);

  const apply = async () => {
    const normalized = normalizeDiscountCode(input);
    if (!normalized) { setError("أدخل كود الخصم"); return; }
    setBusy(true); setError("");
    const request = ++requestId.current;
    try {
      const quote = await fetchDiscountQuote(normalized, JSON.parse(cartKey), methodId);
      if (request !== requestId.current) return;
      setCode(normalized); setAmount(quote.discount_amount); onQuote?.(quote);
    } catch (err) { if (request === requestId.current) { setCode(""); onQuote?.(null); setAmount(0); setError(discountError(err instanceof Error ? err.message : String((err as { message?: string }).message))); } }
    finally { if (request === requestId.current) setBusy(false); }
  };
  return <div className="py-4 border-t border-border space-y-2">
    <label htmlFor="discount-code" className="text-sm font-bold flex items-center gap-2"><Tag className="size-4 text-primary"/>{t("هل لديك كود خصم؟")}</label>
    <div className="flex gap-2">
      <input id="discount-code" value={input} maxLength={50} disabled={busy} onChange={(e) => { setInput(e.target.value.toUpperCase()); setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void apply(); } }} className="min-w-0 flex-1 h-11 px-3 rounded-lg bg-surface-2 border border-border" dir="ltr" placeholder="FPI20" />
      <Button type="button" onClick={apply} disabled={busy} className="h-11">{t(busy ? "جاري التحقق…" : "تطبيق")}</Button>
      {code && <Button type="button" variant="ghost" size="icon" className="h-11 w-11" title={t("إزالة الكود")} aria-label={t("إزالة الكود")} onClick={() => { setCode(""); setInput(""); setError(""); onQuote?.(null); }}><X/></Button>}
    </div>
    <div aria-live="polite">
      {error && <p className="text-xs text-destructive" role="alert">{t(error)}</p>}
      {code && amount > 0 && !error && <p className="text-xs text-primary">{t("تم تطبيق كود الخصم")} <b dir="ltr">{code}</b> · −{formatIQD(amount)}</p>}
    </div>
  </div>;
}