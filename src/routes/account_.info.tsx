import { t, useLanguage } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Loader2, UserRound } from "lucide-react";
import { Layout, Container } from "@/components/Layout";
import { useSession } from "@/lib/auth";
import { parseContact, useProfile } from "@/lib/profile";

export const Route = createFileRoute("/account_/info")({
  head: () => ({
    meta: [
      { title: "معلوماتي — FPI STOR" },
      { name: "description", content: "احفظ اسمك ورقم هاتفك في حسابك حتى تنملي تلقائياً عند كل طلب من FPI STOR." },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "معلوماتي — FPI STOR" },
      { property: "og:description", content: "احفظ معلومات التواصل في حسابك لطلب أسرع." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountPage,
});

const field = "w-full bg-surface-2 border border-border rounded-lg px-3 h-12 text-base focus:border-primary outline-none";

function AccountPage() {
  useLanguage();
  const user = useSession((s) => s.user);
  const ready = useSession((s) => s.ready);
  const load = useProfile((s) => s.load);
  const save = useProfile((s) => s.save);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const uid = user?.id ?? null;
  const fallbackName = user?.name ?? "";
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    setLoading(true);
    load(uid)
      .then((c) => { if (alive && c) { setName(c.name || fallbackName); setPhone(c.phone); } })
      .catch(() => { if (alive) toast.error(t("تعذر تحميل معلوماتك")); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid]);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uid || busy) return;
    const parsed = parseContact({ name, phone });
    if (!parsed.ok) return void toast.error(t(parsed.error));
    setBusy(true);
    try {
      const saved = await save(uid, parsed.value);
      setName(saved.name);
      setPhone(saved.phone);
      toast.success(t("تم حفظ معلوماتك ✅"));
    } catch {
      toast.error(t("تعذر حفظ معلوماتك، حاول مرة ثانية"));
    } finally {
      setBusy(false);
    }
  };
  if (!ready) return <Layout><Container className="py-20 text-center text-muted-foreground">{t("جاري التحميل…")}</Container></Layout>;
  if (!user)
    return (<Layout>
      <Container className="py-20 text-center">
        <UserRound className="w-14 h-14 mx-auto text-muted-foreground mb-4" />
        <h1 className="text-2xl font-black mb-2">{t("معلوماتي")}</h1>
        <p className="text-muted-foreground mb-6">{t("سجّل الدخول حتى تحفظ معلوماتك وتنملي تلقائياً عند الطلب")}</p>
        <Link to="/auth" className="inline-block px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold btn-glow">{t("تسجيل الدخول")}</Link>
      </Container>
    </Layout>);
  return (<Layout>
    <Container className="py-8 max-w-xl">
      <Link to="/account" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="h-4 w-4 ltr:rotate-180" />{t("حسابي")}</Link>
      <h1 className="text-3xl font-black mb-2">{t("معلوماتي")}</h1>
      <p className="text-sm text-muted-foreground mb-6">{t("هذي المعلومات تنملي تلقائياً من تطلب، وما تحتاج تكتبها كل مرة.")}</p>
      <form onSubmit={submit} className="card-neon rounded-2xl p-5 space-y-4" aria-busy={loading}>
        <div>
          <label htmlFor="account-name" className="text-xs text-muted-foreground mb-1 block">{t("الاسم الكامل")}</label>
          <input id="account-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" disabled={loading} className={field} placeholder={t("اسمك الكامل")} />
        </div>
        <div>
          <label htmlFor="account-phone" className="text-xs text-muted-foreground mb-1 block">{t("رقم الهاتف")}</label>
          <input id="account-phone" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ""))} maxLength={16} inputMode="numeric" type="tel" autoComplete="tel" disabled={loading} className={field} placeholder="07XXXXXXXXX" dir="ltr" />
        </div>
        <div>
          <label htmlFor="account-email" className="text-xs text-muted-foreground mb-1 block">{t("البريد الإلكتروني")}</label>
          <input id="account-email" value={user.email ?? ""} readOnly dir="ltr" className={`${field} text-muted-foreground`} />
          <p className="mt-1 text-[11px] text-muted-foreground">{t("هذا بريد تسجيل الدخول وما يتغير من هنا.")}</p>
        </div>
        <button type="submit" disabled={busy || loading} className="w-full h-12 rounded-xl bg-primary text-primary-foreground font-bold btn-glow disabled:opacity-60 inline-flex items-center justify-center gap-2">
          {busy && <Loader2 className="w-4 h-4 animate-spin" />}{busy ? t("جاري الحفظ…") : t("حفظ")}
        </button>
      </form>
    </Container>
  </Layout>);
}
