import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { create } from "zustand";
import { Check, Download, Share, SquarePlus, X } from "lucide-react";
import { toast } from "sonner";
import { t, useLanguage } from "@/lib/i18n";
import { installApp, isIos, isStandalone, useInstall } from "@/lib/push";
import { INSTALL_DISMISS_KEY, parseDismissedAt, shouldShowInstallCard } from "@/lib/install-prompt";

/** Which manual-install help sheet is open, shared by the card and the menu/footer entry. */
const useInstallHelp = create<{
  kind: "ios" | "manual" | null;
  set: (kind: "ios" | "manual" | null) => void;
}>((set) => ({ kind: null, set: (kind) => set({ kind }) }));

function snoozeInstallCard() {
  try {
    localStorage.setItem(INSTALL_DISMISS_KEY, String(Date.now()));
  } catch {
    /* Storage is optional. */
  }
}

async function startInstall(onDone: () => void) {
  const result = await installApp();
  if (result === "installed") {
    toast.success(t("تم تثبيت التطبيق"));
    onDone();
  } else if (result === "dismissed") {
    snoozeInstallCard();
    onDone();
  } else {
    onDone();
    useInstallHelp.getState().set(result);
  }
}

/**
 * Small bottom install card (approved preview): appears only after the
 * visitor has browsed a little, never covers the screen, dismissal snoozes
 * it for days. Install only — notification permission lives in the bell and
 * order banner, so dismissing this never affects notifications.
 */
export function InstallPrompt({ raised }: { raised: boolean }) {
  useLanguage();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const installed = useInstall((s) => s.installed);
  const help = useInstallHelp((s) => s.kind);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const startedAt = useRef(Date.now());
  const scrolled = useRef(0);

  useEffect(() => {
    let dismissedAt: number | null = null;
    try {
      dismissedAt = parseDismissedAt(localStorage.getItem(INSTALL_DISMISS_KEY));
    } catch {
      /* Storage is optional. */
    }
    const check = () => {
      scrolled.current = Math.max(scrolled.current, window.scrollY);
      setVisible(
        shouldShowInstallCard({
          standalone: isStandalone(),
          installed: useInstall.getState().installed,
          dismissedAt,
          now: Date.now(),
          elapsedMs: Date.now() - startedAt.current,
          scrolledPx: scrolled.current,
        }),
      );
    };
    check();
    const timer = setInterval(check, 1000);
    window.addEventListener("scroll", check, { passive: true });
    return () => {
      clearInterval(timer);
      window.removeEventListener("scroll", check);
    };
  }, []);

  const dismiss = () => {
    snoozeInstallCard();
    setDismissed(true);
  };
  const showCard =
    visible &&
    !dismissed &&
    !installed &&
    !help &&
    !pathname.startsWith("/admin") &&
    !pathname.startsWith("/checkout");

  return (
    <>
      {showCard && (
        <div
          role="complementary"
          aria-label={t("ثبّت التطبيق")}
          className={`fixed z-40 left-16 right-3 sm:left-auto sm:right-4 sm:w-96 max-w-[calc(100vw-1.5rem)] rounded-3xl border border-primary/60 bg-background/95 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-xl p-4 animate-in slide-in-from-bottom-4 fade-in duration-300 ${
            raised
              ? "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:bottom-4"
              : "bottom-[max(1rem,env(safe-area-inset-bottom))]"
          }`}
        >
          <div className="flex items-start gap-3">
            <img
              src="/icon-192.png"
              alt=""
              width={52}
              height={52}
              className="w-[52px] h-[52px] rounded-2xl shrink-0"
            />
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="font-black text-[17px] leading-snug">
                {t("ثبّت تطبيق")}{" "}
                <span dir="ltr" className="gold-text">
                  fpistor
                </span>
              </p>
              <p className="text-sm text-muted-foreground leading-snug">
                {t("يفتح بسرعة من شاشتك الرئيسية")}
              </p>
            </div>
            <button
              type="button"
              onClick={dismiss}
              aria-label={t("إغلاق")}
              className="w-9 h-9 -mt-1 -me-1 rounded-xl text-muted-foreground hover:text-foreground flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="mt-3.5 flex gap-2.5">
            <button
              type="button"
              onClick={() => void startInstall(() => setDismissed(true))}
              className="flex-1 min-h-11 rounded-full bg-primary text-primary-foreground font-black text-[15px] flex items-center justify-center gap-2"
            >
              <Download className="w-[18px] h-[18px]" />
              {t("تثبيت")}
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="flex-1 min-h-11 rounded-full border border-border-strong text-muted-foreground font-bold text-[15px]"
            >
              {t("مو هسه")}
            </button>
          </div>
        </div>
      )}
      {help && (
        <InstallHelpSheet
          kind={help}
          onClose={() => {
            snoozeInstallCard();
            useInstallHelp.getState().set(null);
          }}
        />
      )}
    </>
  );
}

/** Permanent install entry for the menu/footer, so the card is never the only way in. */
export function InstallAppButton({
  className,
  onNavigate,
}: {
  className?: string;
  onNavigate?: () => void;
}) {
  useLanguage();
  const installed = useInstall((s) => s.installed);
  const [standalone, setStandalone] = useState(false);
  useEffect(() => {
    setStandalone(isStandalone());
  }, []);
  if (standalone || installed) return null;
  return (
    <button
      type="button"
      className={className}
      onClick={() => {
        onNavigate?.();
        void startInstall(() => {});
      }}
    >
      <Download className="w-4 h-4 text-primary shrink-0" />
      {t("ثبّت التطبيق")}
    </button>
  );
}

function InstallHelpSheet({ kind, onClose }: { kind: "ios" | "manual"; onClose: () => void }) {
  useLanguage();
  const steps = [
    { icon: Share, title: "اضغط زر المشاركة", hint: "المربع والسهم، أسفل سفاري" },
    {
      icon: SquarePlus,
      title: "اختر إضافة إلى الشاشة الرئيسية",
      hint: "مرّر القائمة لأسفل إذا ما شفتها",
    },
    { icon: Check, title: "اضغط «إضافة»", hint: "ويطلع التطبيق بشاشتك الرئيسية" },
  ];
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-help-title"
    >
      <div className="w-full sm:max-w-md max-h-[92dvh] overflow-y-auto bg-background border border-primary/40 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] animate-in slide-in-from-bottom-4 fade-in duration-300">
        <div className="flex flex-col items-center text-center">
          <img
            src="/icon-192.png"
            alt=""
            width={72}
            height={72}
            className="w-[72px] h-[72px] rounded-[20px]"
          />
          <h2 id="install-help-title" className="mt-3 font-black text-xl">
            {t("ضيف المتجر لشاشتك الرئيسية")}
          </h2>
        </div>
        {kind === "ios" || isIos() ? (
          <ol className="mt-5 space-y-2.5">
            {steps.map((step, i) => (
              <li
                key={step.title}
                className="flex items-center gap-3 rounded-2xl bg-surface border border-border px-4 py-3.5"
              >
                <span className="w-10 h-10 rounded-full bg-primary text-primary-foreground font-black text-lg flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold text-[15px] leading-snug">{t(step.title)}</span>
                  <span className="block text-[13px] text-muted-foreground leading-snug">
                    {t(step.hint)}
                  </span>
                </span>
                <step.icon className="w-6 h-6 text-primary shrink-0" />
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-5 rounded-2xl bg-surface border border-border p-4 text-sm leading-relaxed">
            {t("افتح قائمة المتصفح (⋮) واختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»")}
          </p>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full min-h-12 rounded-full bg-primary text-primary-foreground font-black text-base"
        >
          {t("فهمت")}
        </button>
      </div>
    </div>
  );
}
