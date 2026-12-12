import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, MonitorSmartphone, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { t, useLanguage, locale } from "@/lib/i18n";
import { cloud } from "@/lib/cloud-client";
import { accountDeviceLabel, signOutOtherDevices } from "@/lib/account-devices";

export function AccountDevices({ userId }: { userId: string }) {
  useLanguage();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const queryKey = ["account-devices", userId];
  const devices = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await cloud.rpc("my_account_devices");
      if (error) throw error;
      return data ?? [];
    },
    staleTime: 15000,
    retry: 1,
  });
  const logoutOthers = useMutation({
    mutationFn: () => signOutOtherDevices((options) => cloud.auth.signOut(options)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey });
      toast.success(t("تم تسجيل خروج الأجهزة الأخرى"));
    },
    onError: () => toast.error(t("تعذر تسجيل خروج الأجهزة الأخرى، حاول مجدداً")),
  });
  const othersCount = devices.data?.filter((device) => !device.is_current).length ?? 0;
  return <section aria-label={t("الأجهزة المسجّلة")} className="card-neon mt-4 overflow-hidden rounded-2xl">
    <button type="button" aria-expanded={open} aria-controls="account-device-list" onClick={() => setOpen((value) => !value)} className="grid min-h-16 w-full grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 px-4 text-start">
      <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-primary"><MonitorSmartphone className="h-[18px] w-[18px]" /></span>
      <span className="min-w-0 font-semibold">{t("الأجهزة المسجّلة")}</span>
      <span data-testid="device-count" className="min-w-8 rounded-lg bg-primary/15 px-2 py-1 text-center font-bold text-primary">{devices.data ? devices.data.length : "—"}</span>
      <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
    </button>
    {open && <div id="account-device-list" className="space-y-3 border-t border-border p-4">
      <p className="text-xs leading-6 text-muted-foreground">{t("كل متصفح أو جلسة دخول مستقلة تُحسب ضمن الأجهزة المسجّلة.")}</p>
      {devices.isPending ? <p className="text-sm text-muted-foreground">{t("جاري التحميل…")}</p>
        : devices.isError && !devices.data ? <p role="alert" className="text-sm text-destructive">{t("تعذر تحميل الأجهزة، حاول مجدداً")}</p>
        : <ul className="space-y-2">
          {devices.data?.map((device) => <li key={device.session_id} className="rounded-xl border border-border bg-surface-2 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="min-w-0 break-words text-sm font-bold">{accountDeviceLabel(device.user_agent) || t("جهاز غير معروف")}</span>
              {device.is_current && <span className="rounded-lg bg-primary/15 px-2 py-1 text-xs font-bold text-primary">{t("هذا الجهاز")}</span>}
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{t("تاريخ تسجيل الدخول")}: {new Date(device.signed_in_at).toLocaleString(locale())}</p>
            <p className="mt-1 text-[11px] text-muted-foreground">{t("آخر تحديث للجلسة")}: {new Date(device.last_active_at).toLocaleString(locale())}</p>
          </li>)}
        </ul>}
      <button type="button" disabled={devices.isFetching || logoutOthers.isPending} onClick={() => devices.refetch()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm font-semibold disabled:opacity-50"><RefreshCw className={`h-4 w-4 ${devices.isFetching ? "animate-spin" : ""}`} />{t("تحديث الأجهزة")}</button>
      <button type="button" disabled={!othersCount || logoutOthers.isPending || devices.isFetching} onClick={() => { if (window.confirm(t("تسجيل خروج كل الأجهزة الأخرى؟ يبقى هذا الجهاز مسجّلاً."))) logoutOthers.mutate(); }} className="min-h-12 w-full rounded-xl border border-destructive/40 bg-destructive/10 px-3 text-sm font-bold text-destructive disabled:opacity-50">
        {logoutOthers.isPending ? t("جاري تسجيل الخروج…") : t("تسجيل خروج الأجهزة الأخرى")}
      </button>
      <p className="text-xs leading-6 text-muted-foreground">{t("يبقى هذا الجهاز مسجّلاً. قد يستمر وصول الأجهزة الأخرى حتى انتهاء صلاحية جلستها الحالية.")}</p>
    </div>}
  </section>;
}