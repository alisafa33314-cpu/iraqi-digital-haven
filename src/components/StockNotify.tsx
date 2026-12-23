import { t, useLanguage } from "@/lib/i18n";
import { useState } from "react";
import { Bell, Check, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { cloud } from "@/lib/cloud-client";
import type { Product } from "@/lib/data";
import { productCanonical } from "@/lib/product-urls";
import { shareProductText, validateNotifyRequest, whatsappProductLink } from "@/lib/stock-notify";

/**
 * «أعلمني عند التوفر» form for out-of-stock products. Email required,
 * phone optional; stored via the request_stock_notify RPC (no public
 * read of emails/phones). Black/gold, mobile-first, 16px inputs so iOS
 * does not auto-zoom.
 */
export function NotifyMeForm({ product }: { product: Product }) {
  useLanguage();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <div className="card-neon flex items-center gap-2 rounded-2xl p-4 text-sm font-bold text-primary">
        <Check className="h-5 w-5 shrink-0" />
        {t("تمام! راح نعلمك بالإيميل أول ما يرجع المنتج")}
      </div>
    );
  }
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn-glow inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-extrabold text-primary-foreground transition hover:brightness-110"
      >
        <Bell className="h-5 w-5" />
        {t("أعلمني عند التوفر")}
      </button>
    );
  }

  const submit = async () => {
    const v = validateNotifyRequest(email, phone);
    if (!v.ok) {
      toast.error(
        v.error === "invalid_phone" ? t("رقم الهاتف غير صحيح") : t("اكتب إيميل صحيح حتى نعلمك"),
      );
      return;
    }
    setBusy(true);
    try {
      const rpc = cloud.rpc.bind(cloud) as unknown as (
        fn: string,
        args: Record<string, unknown>,
      ) => Promise<{ data: { ok?: boolean } | null; error: unknown }>;
      const { data, error } = await rpc("request_stock_notify", {
        _product_id: product.id,
        _email: v.value.email,
        _phone: v.value.phone,
      });
      if (error || !data?.ok) throw new Error("notify_failed");
      setDone(true);
    } catch {
      toast.error(t("تعذر تسجيل طلبك، حاول مرة ثانية"));
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    "h-12 w-full rounded-xl border border-border bg-surface-2 px-3 text-base text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none";
  return (
    <div className="card-neon space-y-2.5 rounded-2xl p-4">
      <div className="flex items-center gap-2 text-sm font-extrabold">
        <Bell className="h-5 w-5 text-primary" />
        {t("أعلمني عند التوفر")}
      </div>
      <input
        type="email"
        inputMode="email"
        autoComplete="email"
        dir="ltr"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder={t("إيميلك")}
        aria-label={t("إيميلك")}
        className={inputCls}
      />
      <input
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        dir="ltr"
        value={phone}
        onChange={(e) => setPhone(e.target.value)}
        placeholder={t("رقم الهاتف (اختياري)")}
        aria-label={t("رقم الهاتف (اختياري)")}
        className={inputCls}
      />
      <button
        type="button"
        disabled={busy}
        onClick={submit}
        className="btn-glow inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-extrabold text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
      >
        <Bell className="h-5 w-5" />
        {busy ? t("جاري التسجيل…") : t("علّمني أول ما يرجع")}
      </button>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {t("راح يوصلك إيميل واحد فقط من يرجع المنتج، بدون إزعاج.")}
      </p>
    </div>
  );
}

/** WhatsApp (prefilled product message) + share (native sheet, copy fallback). */
export function ProductContactButtons({ product }: { product: Product }) {
  useLanguage();
  const url = productCanonical(product);
  const share = async () => {
    const text = shareProductText({ name: product.name, price: product.price, url });
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, text, url });
        return;
      }
      throw new Error("no_share");
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(url);
        toast.success(t("تم نسخ رابط المنتج بنجاح"));
      } catch {
        toast.error(t("تعذر نسخ الرابط، حاول مرة ثانية"));
      }
    }
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      <a
        href={whatsappProductLink({ name: product.name, price: product.price, url })}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-emerald-500/50 bg-emerald-500/10 px-3 text-sm font-extrabold text-emerald-400 transition hover:bg-emerald-500/20"
      >
        <MessageCircle className="h-5 w-5 shrink-0" />
        {t("اسأل بالواتساب")}
      </a>
      <button
        type="button"
        onClick={share}
        className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-primary/40 bg-surface-2 px-3 text-sm font-extrabold text-foreground transition hover:border-primary"
      >
        <Share2 className="h-5 w-5 shrink-0 text-primary" />
        {t("مشاركة المنتج")}
      </button>
    </div>
  );
}
