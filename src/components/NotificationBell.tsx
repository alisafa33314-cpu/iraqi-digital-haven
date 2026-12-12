import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { toast } from "sonner";
import { locale, t, useLanguage } from "@/lib/i18n";
import { countUnread, useNotifications } from "@/lib/notifications";
import { enablePush, pushEnabled, pushMessage } from "@/lib/push";

export function NotificationBell() {
  useLanguage();
  const { items, seenAt, load, markSeen } = useNotifications();
  const [open, setOpen] = useState(false);
  const [canEnable, setCanEnable] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const unread = countUnread(items, seenAt);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!open) return;
    setCanEnable(!pushEnabled());
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const toggle = () => {
    if (!open) { void load().then(markSeen); }
    setOpen((v) => !v);
  };
  const enable = async () => {
    const result = await enablePush();
    if (result === "enabled") { setCanEnable(false); toast.success(t("تم تفعيل الإشعارات")); }
    else toast.error(t(pushMessage[result]));
  };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={toggle} aria-expanded={open} aria-label={unread > 0 ? `${t("الإشعارات")} (${unread})` : t("الإشعارات")} className="relative w-10 h-10 shrink-0 rounded-lg flex items-center justify-center hover:bg-surface-2 transition-colors duration-150">
        <Bell className="w-5 h-5"/>
        {unread > 0 && (<span className="price absolute top-0.5 end-0.5 min-w-4 h-4 px-1 rounded-full bg-primary text-primary-foreground text-[10px] leading-none font-semibold flex items-center justify-center">{unread > 9 ? "9+" : unread}</span>)}
      </button>
      {open && (
        <div className="fixed sm:absolute inset-x-3 sm:inset-x-auto sm:end-0 top-[4.5rem] sm:top-full sm:mt-2 sm:w-96 max-h-[70vh] overflow-y-auto rounded-xl border border-border-strong bg-surface shadow-lg z-50">
          <div className="px-4 py-3 border-b border-border font-semibold text-sm">{t("الإشعارات")}</div>
          {canEnable && (
            <button type="button" onClick={enable} className="w-full min-h-11 px-4 py-2 text-sm text-start text-primary font-bold border-b border-border hover:bg-surface-2">{t("فعّل الإشعارات حتى توصلك العروض على جهازك")}</button>
          )}
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted-foreground">{t("لا توجد إشعارات حالياً")}</p>
          ) : (
            <ul>
              {items.map((n) => {
                const content = (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <div className="font-bold text-sm" dir="auto">{n.title}</div>
                      {n.body && <p className="text-sm text-muted-foreground mt-0.5 whitespace-pre-line" dir="auto">{n.body}</p>}
                      {n.sent_at && <time className="text-xs text-muted-foreground mt-1 block">{new Date(n.sent_at).toLocaleString(locale())}</time>}
                    </div>
                    {n.image_url && <img src={n.image_url} alt="" loading="lazy" width={56} height={56} className="w-14 h-14 rounded-lg object-cover shrink-0"/>}
                  </div>
                );
                return (
                  <li key={n.id} className="border-b border-border last:border-b-0">
                    {n.url ? <a href={n.url} className="block hover:bg-surface-2" onClick={() => setOpen(false)}>{content}</a> : content}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
