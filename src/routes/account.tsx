import { t, useLanguage } from "@/lib/i18n";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { ChevronLeft, LayoutDashboard, LogOut, Receipt, TicketPercent, UserRound, Wallet, type LucideIcon } from "lucide-react";
import { Layout, Container } from "@/components/Layout";
import { signOutCustomer, useIsAdmin, useSession } from "@/lib/auth";
import { useWallet } from "@/lib/use-wallet";
import { formatIQD } from "@/lib/data";
import { AccountDevices } from "@/components/AccountDevices";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: "حسابي — FPI STOR" },
      { name: "description", content: "قسم حسابك في FPI STOR: معلوماتك، طلباتك وقسائمك." },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "حسابي — FPI STOR" },
      { property: "og:description", content: "معلوماتك، طلباتك وقسائمك في مكان واحد." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AccountHub,
});

const row = "grid min-h-14 w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-4 text-start text-[15px] font-semibold transition-colors duration-150 hover:bg-surface-2";

function Row({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value?: string }) {
  return (<>
    <span className="grid h-9 w-9 place-items-center rounded-full bg-primary/15 text-primary"><Icon className="h-[18px] w-[18px]" /></span>
    <span className="flex min-w-0 items-center justify-between gap-2"><span className="truncate">{label}</span>{value && <span data-testid="account-balance" className="shrink-0 rounded-lg bg-primary/15 px-2 py-1 text-sm font-bold text-primary">{value}</span>}</span>
    <ChevronLeft className="h-4 w-4 text-muted-foreground rtl:rotate-0 ltr:rotate-180" />
  </>);
}

function AccountHub() {
  useLanguage();
  const user = useSession((s) => s.user);
  const ready = useSession((s) => s.ready);
  const isAdmin = useIsAdmin();
  const wallet = useWallet(user?.id);
  const navigate = useNavigate();
  const logout = async () => {
    await signOutCustomer();
    toast.success(t("تم تسجيل الخروج"));
    navigate({ to: "/" });
  };
  if (!ready) return <Layout><Container className="py-20 text-center text-muted-foreground">{t("جاري التحميل…")}</Container></Layout>;
  if (!user)
    return (<Layout>
      <Container className="py-20 text-center">
        <UserRound className="mx-auto mb-4 h-14 w-14 text-muted-foreground" />
        <h1 className="mb-2 text-2xl font-black">{t("حسابي")}</h1>
        <p className="mb-6 text-muted-foreground">{t("سجّل الدخول حتى تشوف معلوماتك وطلباتك وقسائمك")}</p>
        <Link to="/auth" className="btn-glow inline-block rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground">{t("تسجيل الدخول")}</Link>
      </Container>
    </Layout>);
  return (<Layout>
    <Container className="max-w-xl py-8">
      <h1 className="mb-5 text-3xl font-black">{t("حسابي")}</h1>
      <div className="card-neon mb-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl p-4">
        {user.avatarUrl
          ? <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" className="h-14 w-14 rounded-full object-cover" />
          : <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/15 text-xl font-bold text-primary">{(user.name || user.email || "؟").charAt(0)}</span>}
        <div className="min-w-0">
          <div className="truncate text-lg font-bold">{user.name || t("مستخدم")}</div>
          <div dir="ltr" className="truncate text-start text-xs text-muted-foreground">{user.email}</div>
        </div>
      </div>
      <nav aria-label={t("حسابي")} className="card-neon divide-y divide-border overflow-hidden rounded-2xl">
        <Link to="/account/info" className={row}><Row icon={UserRound} label={t("معلوماتي")} /></Link>
        <Link to="/orders" className={row}><Row icon={Receipt} label={t("طلباتي")} /></Link>
        <Link to="/account/wallet" className={row}><Row icon={Wallet} label={t("رصيدي")} {...(wallet.data ? { value: formatIQD(wallet.data.balance) } : {})} /></Link>
        <Link to="/account/coupons" className={row}><Row icon={TicketPercent} label={t("قسائمي")} /></Link>
        {isAdmin && <Link to="/admin" className={row}><Row icon={LayoutDashboard} label={t("لوحة الإدارة")} /></Link>}
      </nav>
      <AccountDevices key={user.id} userId={user.id} />
      <button type="button" onClick={logout} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 font-bold text-destructive">
        <LogOut className="h-4 w-4" />{t("تسجيل الخروج")}
      </button>
    </Container>
  </Layout>);
}
