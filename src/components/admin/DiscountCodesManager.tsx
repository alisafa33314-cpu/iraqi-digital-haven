import { useEffect, useState } from "react";
import { Edit, Trash2, Power, Plus, Save, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cloud } from "@/lib/cloud-client";
import { type DiscountCode, normalizeDiscountCode } from "@/lib/discounts";
import { type Product, formatIQD } from "@/lib/data";
import { t, useLanguage } from "@/lib/i18n";
import { toast } from "sonner";

const empty = { id: "", code: "", discount_type: "percentage", discount_value: "", applies_to_all: true, product_ids: [] as string[], max_uses: "", is_active: true };
const field = "w-full h-11 px-3 rounded-lg border border-border bg-surface-2 text-sm";
export function DiscountCodesManager({ products }: { products: Product[] }) {
  useLanguage();
  const [codes, setCodes] = useState<DiscountCode[]>([]);
  const [form, setForm] = useState<typeof empty | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const load = async () => {
    setLoading(true);
    const { data, error } = await cloud.from("discount_codes").select("*").order("created_at", { ascending: false });
    setLoadError(Boolean(error)); setLoading(false);
    if (!error) setCodes(data ?? []);
  };
  useEffect(() => { void load(); }, []);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const code = normalizeDiscountCode(form.code);
    const value = Number(form.discount_value);
    const limit = form.max_uses === "" ? null : Number(form.max_uses);
    if (!/^[\p{L}\p{N}][\p{L}\p{N}_ -]{0,49}$/u.test(code) || !Number.isFinite(value) || value <= 0 || (form.discount_type === "percentage" && value > 100) || (limit !== null && (!Number.isInteger(limit) || limit < 1)) || (!form.applies_to_all && form.product_ids.length === 0)) {
      toast.error(t("تحقق من الكود وقيمة الخصم والمنتجات المحددة")); return;
    }
    setBusy(true);
    const values = { code, discount_type: form.discount_type, discount_value: value, applies_to_all: form.applies_to_all, product_ids: form.applies_to_all ? [] : form.product_ids, max_uses: limit, is_active: form.is_active };
    const { error } = form.id ? await cloud.from("discount_codes").update(values).eq("id", form.id) : await cloud.from("discount_codes").insert(values);
    setBusy(false);
    if (error) { toast.error(t(error.code === "23505" ? "هذا الكود موجود مسبقاً" : "تعذر حفظ كود الخصم")); return; }
    setForm(null); toast.success(t("تم حفظ كود الخصم")); await load();
  };
  const change = async (row: DiscountCode, remove = false) => {
    if (remove && !confirm(t("هل تريد حذف كود الخصم نهائياً؟"))) return;
    setBusy(true);
    const { error } = remove ? await cloud.from("discount_codes").delete().eq("id", row.id) : await cloud.from("discount_codes").update({ is_active: !row.is_active }).eq("id", row.id);
    setBusy(false);
    if (error) toast.error(t("تعذر تحديث كود الخصم")); else await load();
  };
  return <div className="py-5 space-y-4">
    <Button type="button" onClick={() => setForm({ ...empty, product_ids: [] })} disabled={busy}><Plus/>{t("إنشاء كود جديد")}</Button>
    {form && <form onSubmit={save} className="space-y-4 border-y border-border py-4">
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="text-sm space-y-1"><label htmlFor="discount-name">{t("اسم الكود")}</label><input id="discount-name" required maxLength={50} dir="auto" className={field} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}/></div>
        <div className="text-sm space-y-1"><label htmlFor="discount-type">{t("نوع الخصم")}</label><select id="discount-type" className={field} value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value })}><option value="percentage">{t("نسبة مئوية %")}</option><option value="fixed">{t("مبلغ ثابت د.ع")}</option></select></div>
        <div className="text-sm space-y-1"><label htmlFor="discount-value">{t("قيمة الخصم")}</label><input id="discount-value" required type="number" min="0.01" step="0.01" max={form.discount_type === "percentage" ? 100 : undefined} className={field} value={form.discount_value} onChange={(e) => setForm({ ...form, discount_value: e.target.value })}/></div>
        <div className="text-sm space-y-1"><label htmlFor="discount-limit">{t("الحد الأقصى للاستخدام")}</label><input id="discount-limit" type="number" min="1" step="1" placeholder={t("غير محدود")} className={field} value={form.max_uses} onChange={(e) => setForm({ ...form, max_uses: e.target.value })}/></div>
      </div>
      <fieldset className="flex flex-wrap gap-4 text-sm"><legend className="font-bold mb-2">{t("المنتجات المشمولة")}</legend>
        <label className="flex items-center gap-2 min-h-11"><input type="radio" name="discount-scope" checked={form.applies_to_all} onChange={() => setForm({ ...form, applies_to_all: true })}/>{t("جميع المنتجات")}</label>
        <label className="flex items-center gap-2 min-h-11"><input type="radio" name="discount-scope" checked={!form.applies_to_all} onChange={() => setForm({ ...form, applies_to_all: false })}/>{t("تحديد منتجات معينة")}</label>
      </fieldset>
      {!form.applies_to_all && <div className="grid sm:grid-cols-2 gap-1 max-h-64 overflow-y-auto border border-border rounded-lg p-2">{products.map((p) => <label key={p.id} className="flex items-center gap-2 min-h-11 text-sm"><input type="checkbox" checked={form.product_ids.includes(p.id)} onChange={(e) => setForm({ ...form, product_ids: e.target.checked ? [...form.product_ids, p.id] : form.product_ids.filter((id) => id !== p.id) })}/><span>{t(p.name)}</span></label>)}</div>}
      <div className="flex gap-2"><Button type="submit" disabled={busy}><Save/>{t("حفظ")}</Button><Button variant="outline" type="button" disabled={busy} onClick={() => setForm(null)}><X/>{t("إلغاء")}</Button></div>
    </form>}
    {loading ? <p>{t("جاري التحميل…")}</p> : loadError ? <div role="alert">{t("تعذر تحميل أكواد الخصم")} <Button variant="outline" onClick={load}>{t("حاول مجدداً")}</Button></div> : codes.length === 0 ? <p className="text-sm text-muted-foreground">{t("لا توجد أكواد خصم")}</p> : <div className="divide-y divide-border">{codes.map((row) => <div key={row.id} className="py-4 flex flex-wrap justify-between gap-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-3"><b dir="auto">{row.code}</b><span className="text-primary font-bold">{row.discount_type === "percentage" ? `${row.discount_value}%` : formatIQD(row.discount_value)}</span><span className={row.is_active ? "text-primary text-xs" : "text-muted-foreground text-xs"}>{t(row.is_active ? "مفعّل" : "متوقف")}</span></div>
        <p className="text-xs text-muted-foreground break-words">{row.applies_to_all ? t("جميع المنتجات") : row.product_ids.map((id) => t(products.find((p) => p.id === id)?.name ?? "منتج محذوف")).join("، ")}</p>
        <p className="text-sm">{t("الاستخدام")}: <span dir="ltr">{row.used_count} / {row.max_uses ?? t("غير محدود")}</span></p>
      </div>
      <div className="flex shrink-0 gap-1">
        <Button variant="outline" size="icon" className="h-11 w-11" disabled={busy} title={t("تعديل")} aria-label={`${t("تعديل")} ${row.code}`} onClick={() => setForm({ ...row, discount_value: String(row.discount_value), max_uses: row.max_uses === null ? "" : String(row.max_uses) })}><Edit/></Button>
        <Button variant="outline" size="icon" className="h-11 w-11" disabled={busy} title={t(row.is_active ? "إيقاف" : "تفعيل")} aria-label={`${t(row.is_active ? "إيقاف" : "تفعيل")} ${row.code}`} onClick={() => change(row)}><Power/></Button>
        <Button variant="destructive" size="icon" className="h-11 w-11" disabled={busy} title={t("حذف")} aria-label={`${t("حذف")} ${row.code}`} onClick={() => change(row, true)}><Trash2/></Button>
      </div>
    </div>)}</div>}
  </div>;
}