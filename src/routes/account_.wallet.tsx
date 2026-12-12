import { t, useLanguage, locale } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowRight, Wallet as WalletIcon } from "lucide-react";
import { Layout, Container } from "@/components/Layout";
import { useSession } from "@/lib/auth";
import { cloud } from "@/lib/cloud-client";
import { formatIQD } from "@/lib/data";
import { useWallet, walletKey } from "@/lib/use-wallet";
import { normalizeWalletCode, walletError, WALLET_KIND_LABEL } from "@/lib/wallet";

export const Route = createFileRoute("/account_/wallet")({
  head: () => ({
    meta: [
      { title: "رصيدي — FPI STOR" },
      { name: "description", content: "رصيد حسابك في FPI STOR وتعبئته بكود." },
      { name: "robots", content: "noindex, follow" },
      { property: "og:title", content: "رصيدي — FPI STOR" },
      { property: "og:description", content: "رصيد حسابك وتعبئته بكود." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: WalletPage,
});

function WalletPage() {
  useLanguage();
  const user = useSession((s) => s.user);
  const ready = useSession((s) => s.ready);
  const wallet = useWallet(user?.id);
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale());
  const redeem = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = normalizeWalletCode(code);
    if (!value || value.length > 64) { toast.error(t("كود التعبئة غير صحيح")); return; }
    setBusy(true);
    const { data, error } = await cloud.rpc("redeem_wallet_code", { _code: value });
    setBusy(false);
    if (error) { toast.error(t(walletError(error.message))); return; }
    setCode("");
    const added = (data as { amount?: number } | null)?.amount ?? 0;
    toast.success(`${t("تمت تعبئة رصيدك")} +${formatIQD(added)} ✅`);
    await queryClient.invalidateQueries({ queryKey: walletKey(user?.id) });
  };
  if (!ready) return <Layout><Container className="py-20 text-center text-muted-foreground">{t("جاري التحميل…")}</Container></Layout>;
  if (!user)
    return (<Layout>
      <Container className="py-20 text-center">
        <WalletIcon className="mx-auto mb-4 h-14 w-14 text-muted-foreground" />
        <h1 className="mb-2 text-2xl font-black">{t("رصيدي")}</h1>
        <p className="mb-6 text-muted-foreground">{t("سجّل الدخول حتى تشوف رصيدك")}</p>
        <Link to="/auth" className="btn-glow inline-block rounded-xl bg-primary px-6 py-3 font-bold text-primary-foreground">{t("تسجيل الدخول")}</Link>
      </Container>
    </Layout>);
  const data = wallet.data;
  return (<Layout>
    <Container className="max-w-xl py-8">
      <Link to="/account" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowRight className="h-4 w-4 ltr:rotate-180" />{t("حسابي")}</Link>
      <h1 className="mb-5 text-3xl font-black">{t("رصيدي")}</h1>
      <div className="card-neon rounded-2xl p-5 text-center">
        <div className="text-sm text-muted-foreground">{t("رصيدك الحالي")}</div>
        {wallet.isPending ? <div className="skeleton mx-auto mt-2 h-10 w-40 rounded-lg" aria-busy="true" />
          : wallet.isError && !data ? <p role="alert" className="mt-2 text-sm text-destructive">{t("تعذر تحميل الرصيد، حدّث الصفحة")}</p>
          : <div data-testid="wallet-balance" className="mt-1 text-4xl font-black text-primary">{formatIQD(data?.balance ?? 0)}</div>}
        {data && data.lots.some((l) => l.expires_at) && (<ul className="mt-3 space-y-1 text-xs text-muted-foreground">
          {data.lots.filter((l) => l.expires_at).map((l, i) => (<li key={i} data-testid="wallet-expiry">{formatIQD(l.remaining)} — {t("ينتهي بتاريخ")} {date(l.expires_at ?? "")}</li>))}
        </ul>)}
      </div>
      <form onSubmit={redeem} className="card-neon mt-4 rounded-2xl p-4">
        <label htmlFor="wallet-code" className="mb-2 block font-bold">{t("تعبئة الرصيد بكود")}</label>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <input id="wallet-code" required maxLength={64} dir="ltr" autoComplete="off" autoCapitalize="characters" placeholder="XXXX-XXXX-XXXX-XXXX" value={code} onChange={(e) => setCode(e.target.value)} className="h-12 w-full min-w-0 rounded-xl border border-border bg-surface-2 px-3 font-mono text-base outline-none focus:border-primary" />
          <button type="submit" disabled={busy} className="btn-glow min-h-12 rounded-xl bg-primary px-5 font-bold text-primary-foreground disabled:opacity-60">{busy ? t("جاري التعبئة…") : t("تعبئة")}</button>
        </div>
      </form>
      <h2 className="mb-2 mt-6 text-lg font-black">{t("حركات الرصيد")}</h2>
      {!data ? null : data.transactions.length === 0 ? <p className="text-sm text-muted-foreground">{t("ماكو حركات على رصيدك بعد")}</p>
        : <ul className="card-neon divide-y divide-border overflow-hidden rounded-2xl">
          {data.transactions.map((x) => (<li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3">
            <span className="min-w-0"><span className="block truncate text-sm font-bold">{t(WALLET_KIND_LABEL[x.kind] ?? "حركة رصيد")}</span><span className="block text-[11px] text-muted-foreground">{date(x.created_at)}</span></span>
            <span dir="ltr" className={`shrink-0 font-bold ${x.amount >= 0 ? "text-green-400" : "text-destructive"}`}>{x.amount >= 0 ? "+" : "−"}{formatIQD(Math.abs(x.amount))}</span>
          </li>))}
        </ul>}
    </Container>
  </Layout>);
}
