import { t, useLanguage, locale } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Copy, TicketPercent } from "lucide-react";
import { Layout, Container } from "@/components/Layout";
import { useSession } from "@/lib/auth";
import { cloud } from "@/lib/cloud-client";
import { useDiscount } from "@/lib/discounts";
import { formatIQD } from "@/lib/data";

export const Route = createFileRoute("/account_/coupons")({
  head: () => ({
    meta: [
      { title: "قسائمي — FPI STOR" },
      { name: "description", content: "قسائم الخصم الخاصة بحسابك في FPI STOR." },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "قسائمي — FPI STOR" },
      { property: "og:description", content: "قسائم الخصم الخاصة بحسابك." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CouponsPage,
});

type Coupon = { id: string; code: string; discount_type: string; discount_value: number; usable: boolean; sent_at: string };

function CouponsPage() {
  useLanguage();
  const user = useSession((s) => s.user);
  const ready = useSession((s) => s.ready);
  const chosen = useDiscount((s) => s.code);
  const setCode = useDiscount((s) => s.setCode);
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [failed, setFailed] = useState(false);
  const uid = user?.id ?? null;
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void cloud.rpc("my_coupons").then(({ data, error }) => {
      if (!alive) return;
      setFailed(!!error);
      setCoupons(error ? [] : (data ?? []));
    });
    return () => { alive = false; };
  }, [uid]);
  const back = (<Link to="/account" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="h-4 w-4 ltr:rotate-180" />{t("حسابي")}</Link>);
  if (!ready) return <Layout><Container className="py-20 text-center text-muted-foreground">{t("جاري التحميل…")}</Container></Layout>;
  if (!user)
    return (<Layout>
      <Container className="py-20 text-center">
        <TicketPercent className="mx-auto mb-4 h-14 w-14 text-muted-foreground" />
        <h1 className="mb-2 text-2xl font-black">{t("قسائمي")}</h1>
        <p className="mb-6 text-muted-foreground">{t("سجّل الدخول حتى تشوف قسائمك")}</p>
        <Link to="/auth" className="btn-glow inline-block rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground">{t("تسجيل الدخول")}</Link>
      </Container>
    </Layout>);
  return (<Layout>
    <Container className="max-w-xl py-8">
      {back}
      <h1 className="mb-5 text-3xl font-black">{t("قسائمي")}</h1>
      {coupons === null ? (<div className="space-y-3" aria-busy="true"><div className="skeleton h-28 rounded-2xl" /><div className="skeleton h-28 rounded-2xl" /></div>)
        : failed ? (<p role="alert" className="text-sm text-destructive">{t("تعذر تحميل القسائم، حدّث الصفحة")}</p>)
        : coupons.length === 0 ? (<div className="card-neon rounded-2xl p-8 text-center">
            <TicketPercent className="mx-auto mb-3 h-12 w-12 text-muted-foreground" />
            <p className="font-bold">{t("ما عندك قسائم حالياً")}</p>
            <p className="mt-1 text-sm text-muted-foreground">{t("من يرسل لك المتجر قسيمة خصم تظهر هنا.")}</p>
          </div>)
        : (<ul className="space-y-3">
            {coupons.map((c) => (<li key={c.id} data-testid="coupon" className={`card-neon rounded-2xl p-4 ${c.usable ? "" : "opacity-60"}`}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <div className="text-2xl font-black text-primary">{c.discount_type === "percentage" ? `${c.discount_value}%` : formatIQD(c.discount_value)}<span className="ms-1.5 text-sm font-semibold text-foreground">{t("خصم")}</span></div>
                    <div dir="auto" className="mt-1 break-all font-mono text-sm font-bold">{c.code}</div>
                    <div className="mt-1 text-[11px] text-muted-foreground">{new Date(c.sent_at).toLocaleDateString(locale())}</div>
                  </div>
                  <span className={`shrink-0 rounded-lg border px-2.5 py-1 text-xs font-bold ${c.usable ? "border-green-500/30 bg-green-500/10 text-green-400" : "border-border bg-surface-2 text-muted-foreground"}`}>{c.usable ? t("فعّالة") : t("منتهية")}</span>
                </div>
                {c.usable && (<div className="mt-3 grid grid-cols-2 gap-2">
                    <button type="button" onClick={() => { setCode(c.code); toast.success(t("تم اختيار القسيمة، تتطبق على طلبك بالسلة ✅")); }} className="btn-glow min-h-11 rounded-xl bg-primary text-sm font-bold text-primary-foreground">{chosen === c.code ? t("مختارة للطلب ✓") : t("استخدام القسيمة")}</button>
                    <button type="button" onClick={() => { void navigator.clipboard.writeText(c.code); toast.success(t("تم النسخ")); }} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface-2 text-sm font-bold"><Copy className="h-4 w-4" />{t("نسخ الكود")}</button>
                  </div>)}
              </li>))}
          </ul>)}
    </Container>
  </Layout>);
}
