import { useEffect, useState } from "react";
import { BellRing, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { t, useLanguage } from "@/lib/i18n";
import { enablePush, linkPushOrders, pushEnabled, pushMessage } from "@/lib/push";

/**
 * Asks the customer to turn on order alerts; once this device is registered it shows a
 * short "enabled" confirmation instead.
 * A registered device is linked to the customer's orders so it gets their stage alerts.
 */
export function OrderPushBanner({ orderIds = [] }: { orderIds?: string[] }) {
  useLanguage();
  const [state, setState] = useState<"unknown" | "off" | "on">("unknown");
  const [busy, setBusy] = useState(false);
  const key = orderIds.join(",");
  useEffect(() => {
    if (pushEnabled()) {
      setState("on");
      void linkPushOrders(key ? key.split(",") : []);
    } else setState("off");
  }, [key]);
  if (state === "unknown") return null;
  if (state === "on") {
    return (
      <div role="status" data-testid="order-push-enabled" className="mb-5 flex items-center gap-3 rounded-2xl border border-border bg-surface p-3 sm:p-4">
        <CheckCircle2 className="w-5 h-5 shrink-0 text-primary" />
        <p className="min-w-0 text-sm font-bold leading-6">{t("تم تفعيل الإشعارات ✅ يوصلك تنبيه فوري عند تحديث طلبك")}</p>
      </div>
    );
  }
  const enable = async () => {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (result !== "enabled") return toast.error(t(pushMessage[result]));
    await linkPushOrders(orderIds);
    setState("on");
    toast.success(t("تم تفعيل الإشعارات بنجاح ✅"));
  };
  return (
    <div role="region" aria-label={t("تفعيل الإشعارات")} className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-primary/40 bg-surface p-3 sm:p-4">
      <span className="shrink-0 inline-flex w-10 h-10 items-center justify-center rounded-full bg-primary/15 text-primary border border-primary/30">
        <BellRing className="w-5 h-5" />
      </span>
      <p className="flex-1 min-w-[11rem] text-sm font-bold leading-6">{t("فعّل الإشعارات حتى يوصلك تنبيه فوري من يتم إكمال طلبك 🔔")}</p>
      <button type="button" onClick={enable} disabled={busy} className="shrink-0 w-full sm:w-auto min-h-11 px-5 rounded-xl bg-primary text-primary-foreground font-black text-sm btn-glow disabled:opacity-60">
        {busy ? t("جاري التفعيل…") : t("تفعيل الآن")}
      </button>
    </div>
  );
}
