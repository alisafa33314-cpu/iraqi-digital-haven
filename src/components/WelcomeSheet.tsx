import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Bell, Check, Download, Share, SquarePlus, X } from "lucide-react";
import { toast } from "sonner";
import { t, useLanguage } from "@/lib/i18n";
import { enablePush, installApp, isIos, isStandalone, pushEnabled, pushMessage, useInstall } from "@/lib/push";

const DONE_KEY = "fpi-welcome-done";

export function WelcomeSheet() {
  useLanguage();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const installed = useInstall((s) => s.installed);
  const [open, setOpen] = useState(false);
  const [iosHelp, setIosHelp] = useState(false);
  const [manualHelp, setManualHelp] = useState(false);
  const [notified, setNotified] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let done = false;
    try { done = localStorage.getItem(DONE_KEY) === "1"; } catch { /* Storage is optional. */ }
    if (done || (isStandalone() && pushEnabled())) return;
    setNotified(pushEnabled());
    const timer = setTimeout(() => setOpen(true), 1500);
    return () => clearTimeout(timer);
  }, []);

  const close = () => {
    try { localStorage.setItem(DONE_KEY, "1"); } catch { /* Storage is optional. */ }
    setOpen(false);
  };
  const install = async () => {
    const result = await installApp();
    if (result === "ios") setIosHelp(true);
    else if (result === "manual") setManualHelp(true);
    else if (result === "installed") toast.success(t("تم تثبيت التطبيق"));
  };
  const notify = async () => {
    setBusy(true);
    const result = await enablePush();
    setBusy(false);
    if (result === "enabled") { setNotified(true); toast.success(t("تم تفعيل الإشعارات")); }
    else { if (result === "ios-install-first") setIosHelp(true); toast.error(t(pushMessage[result])); }
  };

  if (!open || pathname.startsWith("/admin") || pathname.startsWith("/checkout")) return null;
  const btn = "w-full min-h-12 px-4 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60";
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="w-full sm:max-w-md bg-surface border border-border rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-4 fade-in duration-300">
        <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <img src="/icon-192.png" alt="" width={48} height={48} className="w-12 h-12 rounded-xl"/>
          <div className="min-w-0">
            <h2 id="welcome-title" className="font-black text-lg">{t("أهلاً بك في FPI STORE")}</h2>
            <p className="text-sm text-muted-foreground">{t("ثبّت المتجر كتطبيق وخلّي العروض توصلك أول بأول")}</p>
          </div>
          <button type="button" onClick={close} aria-label={t("إغلاق")} className="w-11 h-11 rounded-xl bg-surface-2 flex items-center justify-center shrink-0"><X className="w-5 h-5"/></button>
        </div>

        <div className="mt-5 space-y-3">
          {installed ? (
            <div className={`${btn} bg-surface-2 text-muted-foreground`}><Check className="w-5 h-5"/>{t("التطبيق مثبّت على جهازك")}</div>
          ) : (
            <button type="button" onClick={install} className={`${btn} bg-primary text-primary-foreground`}><Download className="w-5 h-5"/>{t("تثبيت التطبيق على جهازك")}</button>
          )}
          {(iosHelp || (manualHelp && isIos())) && (
            <ol className="rounded-xl bg-surface-2 border border-border p-4 space-y-3 text-sm">
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-background flex items-center justify-center shrink-0"><Share className="w-5 h-5 text-primary"/></span>{t("1. اضغط زر المشاركة أسفل المتصفح (سفاري)")}</li>
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-background flex items-center justify-center shrink-0"><SquarePlus className="w-5 h-5 text-primary"/></span>{t("2. اختر «إضافة إلى الشاشة الرئيسية»")}</li>
              <li className="flex items-center gap-3"><span className="w-9 h-9 rounded-lg bg-background flex items-center justify-center shrink-0"><Bell className="w-5 h-5 text-primary"/></span>{t("3. افتح التطبيق من الشاشة الرئيسية وفعّل الإشعارات")}</li>
            </ol>
          )}
          {manualHelp && !isIos() && (
            <p className="rounded-xl bg-surface-2 border border-border p-4 text-sm">{t("افتح قائمة المتصفح (⋮) واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»")}</p>
          )}
          {notified ? (
            <div className={`${btn} bg-surface-2 text-muted-foreground`}><Check className="w-5 h-5"/>{t("الإشعارات مفعّلة")}</div>
          ) : (
            <button type="button" onClick={notify} disabled={busy} className={`${btn} bg-surface-2 border border-border hover:border-primary/60`}><Bell className="w-5 h-5 text-primary"/>{t("تفعيل الإشعارات")}</button>
          )}
          <p className="text-xs text-muted-foreground text-center">{t("يوصلك كل جديد والعروض الحصرية")}</p>
        </div>

        <button type="button" onClick={close} className="mt-3 w-full min-h-11 text-sm text-muted-foreground hover:text-foreground">{notified || installed ? t("تم") : t("تخطي")}</button>
      </div>
    </div>
  );
}
