import { useEffect, useState } from "react";
import { Copy, Plus, Trash2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cloud } from "@/lib/cloud-client";
import { formatIQD } from "@/lib/data";
import { t, useLanguage, locale } from "@/lib/i18n";
import { parseValidDays, walletCodeExpired } from "@/lib/wallet";

type Code = { id: string; code: string; amount: number; valid_days: number | null; duration_start: "creation" | "redemption"; expires_at: string | null; created_at: string; redeemed_at: string | null; redeemed_email: string | null; redeemed_name: string | null };
type Holder = { user_id: string; email: string | null; full_name: string | null; balance: number; next_expiry: string | null };
const field = "w-full h-11 px-3 rounded-lg border border-border bg-surface-2 text-sm";

/** Admin: create balance top-up codes, see who holds balance and withdraw it. */
export function WalletManager() {
  useLanguage();
  const [codes, setCodes] = useState<Code[] | null>(null);
  const [holders, setHolders] = useState<Holder[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [days, setDays] = useState("");
  const [durationStart, setDurationStart] = useState("redemption");
  const [count, setCount] = useState("1");
  const [withdraw, setWithdraw] = useState<Record<string, string>>({});
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale());
  const load = async () => {
    const [c, h] = await Promise.all([cloud.rpc("admin_wallet_codes_v2"), cloud.rpc("admin_wallet_holders")]);
    setFailed(Boolean(c.error || h.error));
    if (!c.error) setCodes((c.data ?? []) as Code[]);
    if (!h.error) setHolders((h.data ?? []) as Holder[]);
  };
  useEffect(() => { void load(); }, []);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = Number(amount), validDays = parseValidDays(days), n = Number(count);
    if (!Number.isInteger(value) || value <= 0 || validDays === undefined || !Number.isInteger(n) || n < 1 || n > 50) { toast.error(t("تحقق من قيمة الرصيد والمدة وعدد الأكواد")); return; }
    setBusy(true);
    const { error } = await cloud.rpc("admin_create_wallet_codes_v2", { _amount: value, _valid_days: validDays as number, _count: n, _duration_start: durationStart });
    setBusy(false);
    if (error) { toast.error(t("تعذر إنشاء أكواد الرصيد")); return; }
    toast.success(t("تم إنشاء أكواد الرصيد ✅")); await load();
  };
  const remove = async (row: Code) => {
    if (!confirm(t("حذف كود الرصيد نهائياً؟"))) return;
    setBusy(true);
    const { error } = await cloud.rpc("admin_delete_wallet_code", { _id: row.id });
    setBusy(false);
    if (error) toast.error(t(error.message.includes("wallet_code_used") ? "هذا الكود مستخدم من قبل" : "تعذر حذف الكود"));
    await load();
  };
  const take = async (h: Holder) => {
    const raw = (withdraw[h.user_id] ?? "").trim();
    const value = raw === "" ? null : Number(raw);
    if (value !== null && (!Number.isInteger(value) || value <= 0 || value > h.balance)) { toast.error(t("مبلغ السحب لازم يكون ضمن رصيد الزبون")); return; }
    if (!confirm(`${t("سحب الرصيد من")} ${h.email ?? ""} — ${formatIQD(value ?? h.balance)}؟`)) return;
    setBusy(true);
    const { error } = await cloud.rpc("admin_withdraw_wallet", value === null ? { _user_id: h.user_id } : { _user_id: h.user_id, _amount: value });
    setBusy(false);
    if (error) toast.error(t("تعذر سحب الرصيد")); else { toast.success(t("تم سحب الرصيد")); setWithdraw((w) => ({ ...w, [h.user_id]: "" })); }
    await load();
  };
  const copy = (code: string) => { void navigator.clipboard.writeText(code); toast.success(t("تم النسخ")); };
  return <div className="space-y-6 py-5">
    <form onSubmit={create} className="space-y-3">
      <h3 className="font-bold">{t("إنشاء أكواد تعبئة")}</h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1 text-sm"><label htmlFor="wallet-amount">{t("قيمة الرصيد (د.ع)")}</label><input id="wallet-amount" required type="number" inputMode="numeric" min="1" step="1" className={field} value={amount} onChange={(e) => setAmount(e.target.value)}/></div>
        <div className="space-y-1 text-sm"><label htmlFor="wallet-days">{t("مدة الرصيد بالأيام")}</label><input id="wallet-days" type="number" inputMode="numeric" min="1" max="3650" step="1" placeholder={t("بدون مدة")} className={field} value={days} onChange={(e) => setDays(e.target.value)}/></div>
        <div className="space-y-1 text-sm"><label htmlFor="wallet-count">{t("عدد الأكواد")}</label><input id="wallet-count" required type="number" inputMode="numeric" min="1" max="50" step="1" className={field} value={count} onChange={(e) => setCount(e.target.value)}/></div>
      </div>
      <div className="space-y-1 text-sm"><label htmlFor="wallet-duration-start">{t("بداية المدة")}</label><select id="wallet-duration-start" className={field} value={durationStart} onChange={(e) => setDurationStart(e.target.value)}><option value="redemption">{t("من استخدام الكود")}</option><option value="creation">{t("من إنشاء الكود")}</option></select></div>
      <p className="text-xs text-muted-foreground">{t(durationStart === "creation" ? "المدة تبدأ من إنشاء الكود. بعدها ينتهي الكود والرصيد الباقي منه، حتى لو استخدمه الزبون متأخر." : "المدة تبدأ من استخدام الزبون للكود، وبعدها ينتهي الرصيد الباقي منه.")}</p>
      <p className="text-xs text-muted-foreground">{t("بدون مدة يعني الكود والرصيد ما ينتهون. كل كود يُستخدم مرة واحدة.")}</p>
      <Button type="submit" disabled={busy}><Plus/>{t("إنشاء")}</Button>
    </form>
    {failed && <div role="alert" className="text-sm text-destructive">{t("تعذر تحميل بيانات الرصيد")} <Button variant="outline" onClick={load}><RefreshCw/>{t("حاول مجدداً")}</Button></div>}
    <section aria-label={t("الزبائن اللي عندهم رصيد")}>
      <h3 className="mb-2 font-bold">{t("الزبائن اللي عندهم رصيد")}</h3>
      {holders === null ? <p className="text-sm text-muted-foreground">{t("جاري التحميل…")}</p> : holders.length === 0 ? <p className="text-sm text-muted-foreground">{t("ماكو زبون عنده رصيد حالياً")}</p>
        : <ul className="divide-y divide-border">{holders.map((h) => <li key={h.user_id} data-testid="wallet-holder" className="space-y-2 py-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <span className="min-w-0"><span className="block truncate font-bold">{h.full_name || "—"}</span><span dir="ltr" className="block truncate text-start text-xs text-muted-foreground">{h.email || "—"}</span></span>
            <span className="shrink-0 font-black text-primary">{formatIQD(h.balance)}</span>
          </div>
          <p className="text-xs text-muted-foreground">{h.next_expiry ? `${t("أقرب انتهاء")}: ${date(h.next_expiry)}` : t("بدون مدة")}</p>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
            <input type="number" inputMode="numeric" min="1" step="1" aria-label={`${t("مبلغ السحب")} ${h.email ?? ""}`} placeholder={t("كل الرصيد")} className={field} value={withdraw[h.user_id] ?? ""} onChange={(e) => setWithdraw((w) => ({ ...w, [h.user_id]: e.target.value }))}/>
            <Button type="button" variant="destructive" className="h-11" disabled={busy} onClick={() => take(h)}>{t("سحب الرصيد")}</Button>
          </div>
        </li>)}</ul>}
    </section>
    <section aria-label={t("أكواد التعبئة")}>
      <h3 className="mb-2 font-bold">{t("أكواد التعبئة")}</h3>
      {codes === null ? <p className="text-sm text-muted-foreground">{t("جاري التحميل…")}</p> : codes.length === 0 ? <p className="text-sm text-muted-foreground">{t("ماكو أكواد رصيد بعد")}</p>
        : <ul className="divide-y divide-border">{codes.map((c) => <li key={c.id} data-testid="wallet-code-row" className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-3">
          <div className="min-w-0 space-y-1">
            <div dir="ltr" className="break-all text-start font-mono text-sm font-bold">{c.code}</div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <span className="font-bold text-primary">{formatIQD(c.amount)}</span>
              <span className="text-muted-foreground">{c.valid_days ? `${t("مدة الرصيد")}: ${c.valid_days} ${t("يوم")}` : t("بدون مدة")}</span>
              {c.valid_days && <span className="text-muted-foreground">{t(c.duration_start === "creation" ? "من إنشاء الكود" : "من استخدام الكود")}</span>}
              {c.expires_at && <span className="text-muted-foreground">{t("ينتهي بتاريخ")} {date(c.expires_at)}</span>}
              <span className={c.redeemed_at ? "text-muted-foreground" : walletCodeExpired(c.expires_at) ? "text-destructive" : "text-green-400"}>{c.redeemed_at ? `${t("مستخدم")} — ${c.redeemed_email ?? c.redeemed_name ?? ""} — ${date(c.redeemed_at)}` : t(walletCodeExpired(c.expires_at) ? "منتهي" : "غير مستخدم")}</span>
            </div>
          </div>
          <div className="flex shrink-0 gap-1">
            <Button type="button" variant="outline" size="icon" className="h-11 w-11" title={t("نسخ الكود")} aria-label={`${t("نسخ الكود")} ${c.code}`} onClick={() => copy(c.code)}><Copy/></Button>
            {!c.redeemed_at && <Button type="button" variant="destructive" size="icon" className="h-11 w-11" disabled={busy} title={t("حذف")} aria-label={`${t("حذف")} ${c.code}`} onClick={() => remove(c)}><Trash2/></Button>}
          </div>
        </li>)}</ul>}
    </section>
  </div>;
}
