import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { useCart } from "@/lib/cart";
import { productSlug } from "@/lib/product-urls";
import { useCatalog } from "@/lib/catalog";
import { formatIQD } from "@/lib/data";
import { Minus, Plus, Trash2, ShoppingBag } from "lucide-react";
import { toast } from "sonner";
import { useState } from "react";
import { DiscountInput } from "@/components/DiscountInput";
import { type DiscountQuote } from "@/lib/discounts";
import { useCheckoutAccess } from "@/lib/use-checkout-access";
import { canProceedToPayment } from "@/lib/checkout-access";
export const Route = createFileRoute("/cart")({
    head: () => ({
        meta: [
            { title: "السلة — FPI STOR" },
            { name: "description", content: "راجع منتجاتك واستكمل عملية الشراء." },
        {property:"og:title", content:"السلة — FPI STOR"},{property:"og:description", content:"راجع منتجاتك واستكمل عملية الشراء."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}],
    }),
    component: CartPage,
});
function CartPage() {
    useLanguage();
    const products = useCatalog((s) => s.products);
    const items = useCart((s) => s.items);
    const setQty = useCart((s) => s.setQty);
    const remove = useCart((s) => s.remove);
    const [quote, setQuote] = useState<DiscountQuote | null>(null);
    const access = useCheckoutAccess();
    const navigate = useNavigate();
    const [continuing, setContinuing] = useState(false);
    const proceed = async () => {
        if (!canProceedToPayment(access.state, continuing)) return;
        setContinuing(true);
        try {
            const result = await access.verify();
            if (result.blocked) return;
            await navigate({ to: "/checkout" });
        } catch {
            toast.error(t("تعذر التحقق من إمكانية الدفع. حاول مرة ثانية"));
        } finally { setContinuing(false); }
    };
    const subtotal = items.reduce((a, i) => a + i.qty * i.product.price, 0);
    if (items.length === 0)
        return (<Layout>
        <Container className="py-20 text-center">
          <ShoppingBag className="w-16 h-16 mx-auto text-muted-foreground mb-4"/>
          <h1 className="text-2xl font-black mb-2">{t("\u0633\u0644\u062A\u0643 \u0641\u0627\u0631\u063A\u0629")}</h1>
          <p className="text-muted-foreground mb-6">{t("\u0623\u0636\u0641 \u0628\u0639\u0636 \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A \u0644\u062A\u0628\u062F\u0623 \u0627\u0644\u062A\u0633\u0648\u0642")}</p>
          <Link to="/" className="inline-block px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold btn-glow">{t(" \u062A\u0635\u0641\u062D \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A ")}</Link>
        </Container>
      </Layout>);
    return (<Layout>
      <Container className="py-10">
        <h1 className="text-3xl font-black mb-6">{t("\u0633\u0644\u0629 \u0627\u0644\u0645\u0634\u062A\u0631\u064A\u0627\u062A")}</h1>
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {items.map((i) => (<div key={i.product.id} className="card-neon rounded-2xl p-4 flex gap-3">
                <img loading="lazy" decoding="async" src={i.product.image} alt={t(i.product.name ?? "")} className="w-20 h-20 rounded-xl object-cover"/>
                <div className="flex-1 min-w-0">
                  <Link to="/product/$id" params={{ id: productSlug(products.find((p) => p.id === i.product.id) ?? i.product) }} className="font-bold text-sm line-clamp-1 hover:text-primary">
                    {t(i.product.name ?? "")}
                  </Link>
                  <div className="text-primary font-black mt-1">{formatIQD(i.product.price)}</div>
                  <div className="flex items-center justify-between mt-2">
                    <div className="flex items-center gap-1 bg-surface-2 rounded-lg p-1">
                      <button onClick={() => setQty(i.product.id, i.qty - 1)} className="w-7 h-7 rounded-md hover:bg-surface flex items-center justify-center">
                        <Minus className="w-3 h-3"/>
                      </button>
                      <span className="w-8 text-center font-bold text-sm">{i.qty}</span>
                      <button onClick={() => {
                const max = typeof i.product.stock === "number" ? i.product.stock : Infinity;
                if (i.qty + 1 > max) {
                    toast.error(t("لا يمكن إضافة أكثر من الكمية المتوفرة"));
                    return;
                }
                setQty(i.product.id, i.qty + 1);
            }} className="w-7 h-7 rounded-md hover:bg-surface flex items-center justify-center">
                        <Plus className="w-3 h-3"/>
                      </button>
                    </div>
                    <button onClick={() => remove(i.product.id)} className="text-destructive hover:opacity-80 p-2">
                      <Trash2 className="w-4 h-4"/>
                    </button>
                  </div>
                </div>
              </div>))}
          </div>

          <aside className="card-neon min-w-0 rounded-2xl p-5 h-fit lg:sticky lg:top-24">
            <h2 className="font-black text-lg mb-4">{t("\u0645\u0644\u062E\u0635 \u0627\u0644\u0637\u0644\u0628")}</h2>
            <div className="space-y-2 text-sm mb-4 pb-4 border-b border-border">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("\u0627\u0644\u0645\u062C\u0645\u0648\u0639 \u0627\u0644\u062C\u0632\u0626\u064A")}</span>
                <span className="font-bold">{formatIQD(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("\u0639\u062F\u062F \u0627\u0644\u0645\u0646\u062A\u062C\u0627\u062A")}</span>
                <span className="font-bold">{items.reduce((a, i) => a + i.qty, 0)}</span>
              </div>
            </div>
            <DiscountInput onQuote={setQuote}/>
            {quote && <div className="flex justify-between text-sm text-primary mb-3"><span>{t("الخصم")} <b dir="auto">{quote.code}</b></span><span>−{formatIQD(quote.discount_amount)}</span></div>}
            <div className="flex justify-between text-lg font-black mb-5">
              <span>{t("\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A")}</span>
              <span className="text-primary text-glow">{formatIQD(quote?.total ?? subtotal)}</span>
            </div>
            {access.state === "blocked" && <p role="alert" className="mb-3 text-sm text-destructive">{t("عذراً، لا يمكنك إتمام الطلب")}</p>}
            {access.state === "error" && <div role="alert" className="mb-3 text-sm text-destructive">{t("تعذر التحقق من إمكانية الدفع. حاول مرة ثانية")} <button type="button" onClick={() => void access.refresh()} className="underline">{t("إعادة المحاولة")}</button></div>}
            <button type="button" onClick={() => void proceed()} disabled={!canProceedToPayment(access.state, continuing)} className="block w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-center btn-glow disabled:opacity-50 disabled:cursor-not-allowed">{t("متابعة الدفع")}</button>
            <div className="text-[11px] text-muted-foreground text-center mt-3">{t(" * \u0642\u062F \u062A\u064F\u0636\u0627\u0641 \u0636\u0631\u064A\u0628\u0629 \u0639\u0646\u062F \u0627\u062E\u062A\u064A\u0627\u0631 \u0622\u0633\u064A\u0627 \u0633\u064A\u0644 ")}</div>
          </aside>
        </div>
      </Container>
    </Layout>);
}
