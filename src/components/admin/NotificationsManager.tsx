import { useEffect, useState } from "react";
import { BellOff, BellRing, Edit, Plus, Save, Send, Trash2, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cloud } from "@/lib/cloud-client";
import { locale, t, useLanguage } from "@/lib/i18n";
import type { StoreNotification } from "@/lib/notifications";
import { adminOrderPushEnabled, disableAdminOrderPush, enablePush, pushMessage } from "@/lib/push";
import { adminSendNotification } from "@/lib/push.functions";
import { uploadImage } from "@/lib/upload";

const empty = { id: "", title: "", body: "", url: "", image_url: "" };
const field = "w-full min-h-11 px-3 py-2 rounded-lg border border-border bg-surface-2 text-sm";
const statusLabel: Record<string, string> = { sent: "مُرسل", draft: "مسودة", scheduled: "مجدول" };

async function accessToken() {
  const { data } = await cloud.auth.getSession();
  return data.session?.access_token ?? "";
}

export function NotificationsManager() {
  useLanguage();
  const send = useServerFn(adminSendNotification);
  const [rows, setRows] = useState<StoreNotification[]>([]);
  const [counts, setCounts] = useState<{ subscribers: number; sent: number; admin_devices?: number } | null>(null);
  const [orderAlerts, setOrderAlerts] = useState<boolean | null>(null);
  const [form, setForm] = useState<typeof empty | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await cloud.from("notifications").select("*").order("created_at", { ascending: false });
    setLoadError(Boolean(error)); setLoading(false);
    if (!error) setRows(data ?? []);
    const stats = await cloud.rpc("admin_push_stats");
    setCounts(stats.error ? null : (stats.data as { subscribers: number; sent: number; admin_devices?: number }));
    setOrderAlerts(await adminOrderPushEnabled());
  };
  useEffect(() => { void load(); }, []);

  const toggleOrderAlerts = async () => {
    setBusy(true);
    try {
      if (orderAlerts) {
        if (await disableAdminOrderPush()) toast.success(t("تم إيقاف إشعارات الطلبات الجديدة على هذا الجهاز"));
        else toast.error(t("تعذر إيقاف إشعارات الطلبات، حاول مرة ثانية"));
      } else {
        const result = await enablePush("admin-orders");
        if (result === "enabled") toast.success(t("تم تفعيل إشعارات الطلبات الجديدة على هذا الجهاز"));
        else toast.error(t(pushMessage[result]));
      }
      await load();
    } finally { setBusy(false); }
  };

  const deliver = async (id: string) => {
    const result = await send({ data: { accessToken: await accessToken(), id } });
    if (result.ok) toast.success(`${t("تم إرسال الإشعار")} — ${t("عدد المستلمين")}: ${result.recipients}`);
    else toast.error(t("تعذر إرسال الإشعار"));
    return result.ok;
  };

  const save = async (andSend: boolean) => {
    if (!form) return;
    const title = form.title.trim();
    const url = form.url.trim();
    if (!title || title.length > 120 || form.body.length > 500) { toast.error(t("اكتب عنوان الإشعار (حتى 120 حرف) ونص لا يتجاوز 500 حرف")); return; }
    if (url && !/^(\/(?!\/)|https:\/\/)/.test(url)) { toast.error(t("الرابط يجب أن يبدأ بـ / أو https://")); return; }
    setBusy(true);
    try {
      const values = { title, body: form.body.trim(), url: url || null, image_url: form.image_url || null };
      const saved = form.id
        ? await cloud.from("notifications").update(values).eq("id", form.id).select("id").single()
        : await cloud.from("notifications").insert(values).select("id").single();
      if (saved.error || !saved.data) { toast.error(t("تعذر حفظ الإشعار")); return; }
      if (andSend) await deliver(saved.data.id); else toast.success(t("تم حفظ الإشعار"));
      setForm(null);
      await load();
    } catch { toast.error(t("تعذر إرسال الإشعار")); } finally { setBusy(false); }
  };

  const resend = async (row: StoreNotification) => {
    if (!confirm(t("إرسال هذا الإشعار لجميع المشتركين الآن؟"))) return;
    setBusy(true);
    try { await deliver(row.id); await load(); } catch { toast.error(t("تعذر إرسال الإشعار")); } finally { setBusy(false); }
  };
  const remove = async (row: StoreNotification) => {
    if (!confirm(t("هل تريد حذف الإشعار نهائياً؟"))) return;
    setBusy(true);
    const { error } = await cloud.from("notifications").delete().eq("id", row.id);
    setBusy(false);
    if (error) toast.error(t("تعذر حذف الإشعار")); else await load();
  };
  const pickImage = async (file: File | undefined) => {
    if (!file || !form) return;
    setBusy(true);
    try { setForm({ ...form, image_url: await uploadImage(file, "notifications") }); }
    catch { toast.error(t("تعذر رفع الصورة")); } finally { setBusy(false); }
  };

  return <div className="py-5 space-y-4">
    <div className="rounded-xl border border-border bg-surface-2 p-4 space-y-3">
      <div className="space-y-1">
        <div className="font-bold">{t("إشعارات الطلبات الجديدة (للأدمن فقط)")}</div>
        <p className="text-sm text-muted-foreground">{t("يوصلك إشعار فوري على هذا الجهاز عند كل طلب جديد. لا يظهر للزبائن ولا في جرس الإشعارات.")}</p>
      </div>
      {orderAlerts && <p className="text-sm font-bold text-primary" role="status">{t("مفعّلة على هذا الجهاز ✓")}</p>}
      <Button type="button" variant={orderAlerts ? "outline" : "default"} disabled={busy || orderAlerts === null} onClick={() => void toggleOrderAlerts()}>
        {orderAlerts ? <BellOff/> : <BellRing/>}
        {t(orderAlerts ? "إيقاف إشعارات الطلبات على هذا الجهاز" : "تفعيل إشعارات الطلبات الجديدة على هذا الجهاز")}
      </Button>
      <p className="text-xs text-muted-foreground">{t("أجهزة الأدمن المسجلة")}: {counts?.admin_devices ?? "—"}</p>
    </div>

    <div className="grid grid-cols-2 gap-3">
      <div className="rounded-xl border border-border bg-surface-2 p-4"><div className="text-xs text-muted-foreground">{t("المشتركون بالإشعارات")}</div><div className="text-2xl font-black mt-1">{counts ? counts.subscribers : "—"}</div></div>
      <div className="rounded-xl border border-border bg-surface-2 p-4"><div className="text-xs text-muted-foreground">{t("الإشعارات المُرسلة")}</div><div className="text-2xl font-black mt-1">{counts ? counts.sent : "—"}</div></div>
    </div>

    <Button type="button" onClick={() => setForm({ ...empty })} disabled={busy}><Plus/>{t("إشعار جديد")}</Button>

    {form && <form onSubmit={(e) => { e.preventDefault(); void save(true); }} className="space-y-3 border-y border-border py-4">
      <div className="text-sm space-y-1"><label htmlFor="notif-title">{t("عنوان الإشعار")}</label><input id="notif-title" required maxLength={120} dir="auto" placeholder={t("عرض خاص لفترة محدودة 🔥")} className={field} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/></div>
      <div className="text-sm space-y-1"><label htmlFor="notif-body">{t("نص الإشعار")}</label><textarea id="notif-body" rows={3} maxLength={500} dir="auto" className={field} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}/></div>
      <div className="text-sm space-y-1"><label htmlFor="notif-url">{t("رابط عند الضغط (اختياري)")}</label><input id="notif-url" dir="ltr" maxLength={500} placeholder="/category/netflix" className={field} value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })}/></div>
      <div className="text-sm space-y-1">
        <label htmlFor="notif-image">{t("صورة مصغرة (اختياري)")}</label>
        <div className="flex flex-wrap items-center gap-3">
          {form.image_url && <img src={form.image_url} alt="" className="w-14 h-14 rounded-lg object-cover"/>}
          <input id="notif-image" type="file" accept="image/*" disabled={busy} className="text-sm min-h-11" onChange={(e) => void pickImage(e.target.files?.[0])}/>
          {form.image_url && <Button type="button" variant="outline" disabled={busy} onClick={() => setForm({ ...form, image_url: "" })}><X/>{t("إزالة الصورة")}</Button>}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}><Send/>{t("إرسال فوري للجميع")}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => void save(false)}><Save/>{t(form.id ? "حفظ التعديل" : "حفظ كمسودة")}</Button>
        <Button type="button" variant="outline" disabled={busy} onClick={() => setForm(null)}><X/>{t("إلغاء")}</Button>
      </div>
    </form>}

    {loading ? <p>{t("جاري التحميل…")}</p> : loadError ? <div role="alert">{t("تعذر تحميل الإشعارات")} <Button variant="outline" onClick={load}>{t("حاول مجدداً")}</Button></div> : rows.length === 0 ? <p className="text-sm text-muted-foreground">{t("لا توجد إشعارات بعد")}</p> : <div className="divide-y divide-border">{rows.map((row) => <div key={row.id} className="py-4 flex flex-wrap justify-between gap-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-3"><b dir="auto" className="break-words">{row.title}</b><span className={row.status === "sent" ? "text-primary text-xs font-bold" : "text-muted-foreground text-xs"}>{t(statusLabel[row.status] ?? row.status)}</span></div>
        {row.body && <p className="text-sm text-muted-foreground break-words whitespace-pre-line" dir="auto">{row.body}</p>}
        <p className="text-xs text-muted-foreground">{new Date(row.sent_at ?? row.created_at).toLocaleString(locale())}{row.status === "sent" && <> · {t("عدد المستلمين")}: {row.recipients_count}</>}</p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button variant="outline" size="icon" className="h-11 w-11" disabled={busy} title={t(row.status === "sent" ? "إعادة إرسال" : "إرسال")} aria-label={`${t(row.status === "sent" ? "إعادة إرسال" : "إرسال")} ${row.title}`} onClick={() => void resend(row)}><Send/></Button>
        <Button variant="outline" size="icon" className="h-11 w-11" disabled={busy} title={t("تعديل")} aria-label={`${t("تعديل")} ${row.title}`} onClick={() => setForm({ id: row.id, title: row.title, body: row.body, url: row.url ?? "", image_url: row.image_url ?? "" })}><Edit/></Button>
        <Button variant="destructive" size="icon" className="h-11 w-11" disabled={busy} title={t("حذف")} aria-label={`${t("حذف")} ${row.title}`} onClick={() => void remove(row)}><Trash2/></Button>
      </div>
    </div>)}</div>}
  </div>;
}
