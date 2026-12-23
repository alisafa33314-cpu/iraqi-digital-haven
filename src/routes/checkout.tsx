import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { useCart, useMyOrderIds, useCustomerInfo } from "@/lib/cart";
import { OrderPushBanner } from "@/components/OrderPushBanner";
import { formatIQD } from "@/lib/data";
import { useCatalog } from "@/lib/catalog";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Upload, Check, Copy, Pencil, Wallet } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useWallet, walletKey } from "@/lib/use-wallet";
import { walletCovers, walletPayment, walletError } from "@/lib/wallet";
import { hasSavedContact, useProfile } from "@/lib/profile";
import { cloud as supabase } from "@/lib/cloud-client";
import { uploadPaymentProof } from "@/lib/upload";
import { useCheckoutAccess } from "@/lib/use-checkout-access";
import { canProceedToPayment } from "@/lib/checkout-access";
import { useSession, signInWithGoogle } from "@/lib/auth";
import { GoogleIcon } from "@/components/GoogleIcon";
import { normalizeIraqiWhatsApp } from "@/lib/customer-whatsapp";
import { DiscountInput } from "@/components/DiscountInput";
import { useDiscount, discountError, type DiscountQuote } from "@/lib/discounts";
export const Route = createFileRoute("/checkout")({
    head: () => ({ meta: [{ title: "إتمام الطلب — FPI STOR" },{name:"description", content:"Manage your FPI STOR orders and account."},{property:"og:title", content:"إتمام الطلب — FPI STOR"},{property:"og:description", content:"Manage your FPI STOR orders and account."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}] }),
    component: CheckoutPage,
});
function CheckoutPage() {
    useLanguage();
    const nav = useNavigate();
    const access = useCheckoutAccess();
    const items = useCart((s) => s.items);
    const clear = useCart((s) => s.clear);
    const addId = useMyOrderIds((s) => s.addId);
    const paymentMethods = useCatalog((s) => s.paymentMethods);
    const savedInfo = useCustomerInfo((s) => s.info);
    const saveInfo = useCustomerInfo((s) => s.save);
    const clearInfo = useCustomerInfo((s) => s.clearInfo);
    const user = useSession((s) => s.user);
    const [methodId, setMethodId] = useState<string>("");
    const [proof, setProof] = useState<File | null>(null);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [email, setEmail] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [autofilled, setAutofilled] = useState(false);
    // معلومات محفوظة بالحساب: تظهر كملخص بدل الحقول
    const [fromAccount, setFromAccount] = useState(false);
    const [editContact, setEditContact] = useState(false);
    const loadProfile = useProfile((s) => s.load);
    const [googleBusy, setGoogleBusy] = useState(false);
    const discountCode = useDiscount((s) => s.code);
    const [quote, setQuote] = useState<DiscountQuote | null>(null);
    const [lastDiscount, setLastDiscount] = useState({ key: "", amount: 0 });
    const discountKey = JSON.stringify([discountCode, items.map((i) => [i.product.id, i.qty])]);
    const handleQuote = useCallback((value: DiscountQuote | null) => {
        setQuote(value);
        if (value) setLastDiscount({ key: discountKey, amount: value.discount_amount });
    }, [discountKey]);
    const wallet = useWallet(user?.id);
    const queryClient = useQueryClient();
    const [useBalance, setUseBalance] = useState(false);
    const payWithWallet = Boolean(user) && useBalance;
    const handleGoogle = async () => {
        if (googleBusy)
            return;
        setGoogleBusy(true);
        try {
            const r = await signInWithGoogle();
            if (!r.redirected)
                toast.success(t("تم تسجيل الدخول"));
        }
        catch (err: any) {
            toast.error(t("فشل تسجيل الدخول: " + (err?.message || "")));
        }
        finally {
            setGoogleBusy(false);
        }
    };
    useEffect(() => {
        if (!methodId && paymentMethods[0])
            setMethodId(paymentMethods[0].id);
    }, [paymentMethods, methodId]);
    // تعبئة تلقائية من البيانات المحفوظة في المتصفح
    useEffect(() => {
        if (!savedInfo)
            return;
        if (name || phone || email)
            return;
        setName(savedInfo.name || "");
        setPhone(savedInfo.phone || "");
        setEmail(savedInfo.email || "");
        if (savedInfo.name || savedInfo.phone)
            setAutofilled(true);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedInfo]);
    // تعبئة تلقائية من حساب الزبون المسجّل (جوجل)
    useEffect(() => {
        if (!user)
            return;
        setName((n) => n || user.name || "");
        setEmail((e) => e || user.email || "");
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);
    // معلومات التواصل المحفوظة بالحساب تغني عن كتابتها بكل طلب
    useEffect(() => {
        if (!user) { setFromAccount(false); return; }
        let alive = true;
        loadProfile(user.id).then((c) => {
            if (!alive || !c) return;
            if (c.name) setName(c.name);
            if (c.phone) setPhone(c.phone);
            setFromAccount(hasSavedContact(c));
        }, () => { });
        return () => { alive = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id]);
    const contactSummary = fromAccount && !editContact;
    const subtotal = items.reduce((a, i) => a + i.qty * i.product.price, 0);
    const discount = discountCode && lastDiscount.key === discountKey ? lastDiscount.amount : 0;
    const walletOnly = payWithWallet && walletCovers(wallet.data?.balance, subtotal - discount);
    const selected = walletOnly ? undefined : paymentMethods.find((m) => m.id === methodId);
    const tax = Math.round((subtotal - discount) * (selected?.tax ?? 0));
    const total = Math.round(subtotal - discount + tax);
    const balancePayment = walletPayment(payWithWallet ? wallet.data?.balance : 0, total);
    const needsTransfer = !walletOnly;
    if (items.length === 0)
        return (<Layout>
        <Container className="py-20 text-center">
          <h1 className="text-2xl font-black mb-2">{t("\u0644\u0627 \u062A\u0648\u062C\u062F \u0645\u0646\u062A\u062C\u0627\u062A \u0644\u0644\u062F\u0641\u0639")}</h1>
        </Container>
      </Layout>);
    const copyNumber = async (n: string) => {
        try {
            await navigator.clipboard.writeText(n);
            toast.success(t("تم نسخ الرقم"));
        }
        catch {
            toast.error(t("تعذر النسخ"));
        }
    };
    // جلب عنوان IP الزبون من خدمة خارجية (احتياطي إن لم يتوفر من السيرفر)
    const fetchPublicIp = async (): Promise<string | null> => {
        const sources = [
            { url: "https://api.ipify.org?format=json", pick: (j: any) => j?.ip },
            { url: "https://ipapi.co/json/", pick: (j: any) => j?.ip },
        ];
        for (const s of sources) {
            try {
                const ctl = new AbortController();
                const t = setTimeout(() => ctl.abort(), 4000);
                const res = await fetch(s.url, { signal: ctl.signal });
                clearTimeout(t);
                if (!res.ok)
                    continue;
                const ip = s.pick(await res.json());
                if (typeof ip === "string" && ip.trim())
                    return ip.trim();
            }
            catch {
                /* try next */
            }
        }
        return null;
    };
    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!canProceedToPayment(access.state, submitting)) return;
        if (!name.trim() || !phone.trim())
            return toast.error(t("الرجاء إدخال الاسم ورقم الهاتف"));
        if (!normalizeIraqiWhatsApp(phone))
            return toast.error(t("اكتب رقم واتساب عراقي صحيح يبدأ بـ 07"));
        if (!selected && needsTransfer)
            return toast.error(t("اختر طريقة الدفع"));
        if (payWithWallet && !wallet.data) return toast.error(t("انتظر تحميل رصيدك"));
        if (needsTransfer && !proof)
            return toast.error(t("الرجاء رفع صورة إثبات الدفع لإكمال الطلب"));
        if (discountCode && quote?.code !== discountCode)
            return toast.error(t("انتظر التحقق من كود الخصم"));
        setSubmitting(true);
        try {
            // Recheck before any upload; never proceed on an unavailable check.
            const eligibility = await access.refresh();
            if (eligibility.error || !eligibility.data) throw new Error("تعذر التحقق من إمكانية الدفع. حاول مرة ثانية");
            if (eligibility.data.blocked) return toast.error(t("عذراً، لا يمكنك إتمام الطلب"));
            let clientIp: string | null = null;
            try {
                clientIp = await fetchPublicIp();
            }
            catch {
                clientIp = null;
            }
            clientIp = eligibility.data.ip || clientIp;
            const orderId = crypto.randomUUID();
            // مفتاح خاص يثبت لاحقاً أن هذا الجهاز هو صاحب الطلب
            const guestToken = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
            let proofUrl: string | null = null;
            if (needsTransfer && proof) try {
                proofUrl = await uploadPaymentProof(proof);
            }
            catch (upErr: any) {
                throw new Error("فشل رفع إثبات الدفع: " + (upErr?.message || ""));
            }
            const { error } = walletOnly || !selected ? await supabase.rpc("submit_checkout_wallet", {
                _order_id: orderId,
                _items: items.map((i) => ({ product_id: i.product.id, quantity: i.qty })),
                _customer_name: name.trim(),
                _customer_phone: phone.trim(),
                _customer_email: email.trim(),
                _customer_ip: clientIp ?? "",
                _discount_code: discountCode,
                _expected_total: total,
                _guest_token: guestToken,
            }) : payWithWallet && balancePayment.applied > 0 ? await supabase.rpc("submit_checkout_wallet_split", {
                _order_id: orderId,
                _items: items.map((i) => ({ product_id: i.product.id, quantity: i.qty })),
                _payment_method_id: selected.id,
                _customer_name: name.trim(),
                _customer_phone: phone.trim(),
                _customer_email: email.trim(),
                _customer_ip: clientIp ?? "",
                _payment_proof_url: proofUrl ?? "",
                _discount_code: discountCode,
                _expected_total: total,
                _guest_token: guestToken,
                _expected_wallet_amount: balancePayment.applied,
            }) : await supabase.rpc("submit_checkout_v2", {
                _order_id: orderId,
                _items: items.map((i) => ({ product_id: i.product.id, quantity: i.qty })),
                _payment_method_id: selected.id,
                _customer_name: name.trim(),
                _customer_phone: phone.trim(),
                _customer_email: email.trim(),
                _customer_ip: clientIp ?? "",
                _payment_proof_url: proofUrl ?? "",
                _discount_code: discountCode,
                _expected_total: total,
                _guest_token: guestToken,
            });
            if (error)
                throw error;
            if (payWithWallet) void queryClient.invalidateQueries({ queryKey: walletKey(user?.id) });
            addId(orderId, guestToken);
            clear();
            useDiscount.getState().setCode("");
            saveInfo({ name: name.trim(), phone: phone.trim(), email: email.trim() });
            console.info(`[notify] order ${orderId} saved — admin notifications dispatched by database trigger`);
            toast.success(t("تم إرسال طلبك بنجاح — الحالة: قيد التنفيذ"));
            nav({ to: "/orders" });
        }
        catch (err: any) {
            const msg = String(err?.message || "");
            if (/discount_|checkout_total_changed/.test(msg)) {
                setQuote(null);
                toast.error(t(discountError(msg)));
            } else if (/wallet_insufficient|wallet_balance_changed/.test(msg)) {
                void queryClient.invalidateQueries({ queryKey: walletKey(user?.id) });
                toast.error(t(walletError(msg)));
            } else if (/row-level security|violates row-level|order_rejected/i.test(msg)) {
                toast.error(t("عذراً، لا يمكنك إتمام الطلب"));
            }
            else {
                toast.error(t("فشل إرسال الطلب: " + (msg || "خطأ")));
            }
        }
        finally {
            setSubmitting(false);
        }
    };
    if (access.state !== "allowed") return (<Layout><Container className="py-10">
      <h1 className="text-2xl font-black mb-5">{t("إتمام الطلب")}</h1>
      {access.state !== "checking" && <p role="alert" className="text-destructive">{t(access.state === "blocked" ? "عذراً، لا يمكنك إتمام الطلب" : "تعذر التحقق من إمكانية الدفع. حاول مرة ثانية")}</p>}
      {access.state === "error" && <button type="button" onClick={() => void access.refresh()} className="mt-4 underline">{t("إعادة المحاولة")}</button>}
    </Container></Layout>);
    return (<Layout>
      <Container className="py-6 md:py-10 pb-28 md:pb-10">
        <h1 className="text-2xl md:text-3xl font-black mb-5">{t("\u0625\u062A\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628")}</h1>
        <OrderPushBanner/>
        <form onSubmit={submit} className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="card-neon rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-black flex items-center gap-2"><span className="inline-flex w-7 h-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-black">1</span>{t("معلومات التواصل")}</h2>
                {user ? (<span className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg bg-green-500/10 border border-green-500/30 text-green-400 font-bold">
                    <GoogleIcon className="w-3.5 h-3.5"/>{t(" \u0645\u0633\u062C\u0644 \u0627\u0644\u062F\u062E\u0648\u0644: ")}{user.email}
                  </span>) : (<button type="button" onClick={handleGoogle} disabled={googleBusy} className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg bg-white text-black font-bold hover:opacity-90 transition disabled:opacity-60">
                    {googleBusy ? t("جاري الاتصال…") : (<><GoogleIcon className="w-3.5 h-3.5"/>{t(" \u0627\u0644\u062F\u062E\u0648\u0644 \u0628\u062D\u0633\u0627\u0628 \u062C\u0648\u062C\u0644")}</>)}
                  </button>)}
              </div>
              {contactSummary && (<div data-testid="saved-contact" className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-xl border border-green-500/30 bg-green-500/5 p-3">
                  <div className="min-w-0 text-sm">
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-green-400"><Check className="w-3.5 h-3.5 shrink-0"/>{t("معلوماتك محفوظة بحسابك")}</div>
                    <div className="font-bold break-words">{name}</div>
                    <div dir="ltr" className="text-start text-muted-foreground">{phone}</div>
                    {email && <div dir="ltr" className="text-start text-muted-foreground break-all">{email}</div>}
                  </div>
                  <button type="button" onClick={() => setEditContact(true)} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-bold hover:border-primary/50"><Pencil className="w-3 h-3"/>{t("تعديل")}</button>
                </div>)}
              <div className={contactSummary ? "hidden" : "grid sm:grid-cols-2 gap-3"}>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">{t("\u0627\u0644\u0627\u0633\u0645 \u0627\u0644\u0643\u0627\u0645\u0644")}</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} className="w-full bg-surface-2 border border-border rounded-lg px-3 h-12 text-base focus:border-primary outline-none" placeholder={t("اسمك الكامل")}/>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">{t("رقم الهاتف (واتساب)")}</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ""))} inputMode="numeric" pattern="[0-9]*" type="tel" autoComplete="tel" className="w-full bg-surface-2 border border-border rounded-lg px-3 h-12 text-base focus:border-primary outline-none" placeholder="07XXXXXXXXX" dir="ltr"/>
                  <p className="text-[11px] text-muted-foreground mt-1">{t("يوصلك تأكيد الطلب وحالته على واتساب")}</p>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-muted-foreground mb-1 block">{t(" \u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A ")}<span className="opacity-60">{t("(\u0627\u062E\u062A\u064A\u0627\u0631\u064A)")}</span>
                  </label>
                  <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-surface-2 border border-border rounded-lg px-3 h-12 text-base focus:border-primary outline-none" placeholder="you@example.com" dir="ltr"/>
                </div>
              </div>
              {autofilled && !contactSummary && (<div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-green-400">
                  <Check className="w-3.5 h-3.5"/>
                  <span>{t("\u062A\u0645 \u062A\u0639\u0628\u0626\u0629 \u0628\u064A\u0627\u0646\u0627\u062A\u0643 \u062A\u0644\u0642\u0627\u0626\u064A\u0627\u064B \u0644\u062A\u0633\u0647\u064A\u0644 \u0637\u0644\u0628\u0643")}</span>
                  <button type="button" onClick={() => { clearInfo(); setName(""); setPhone(""); setEmail(""); setAutofilled(false); }} className="text-[11px] px-2 py-1 rounded-md bg-surface-2 border border-border text-muted-foreground font-bold hover:border-primary/50">{t(" \u0645\u0633\u062D \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u062D\u0641\u0648\u0638\u0629 ")}</button>
                </div>)}
            </div>


            <div className="card-neon rounded-2xl p-5">
              <h2 className="font-black mb-4 flex items-center gap-2"><span className="inline-flex w-7 h-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-black">2</span>{t("اختر طريقة الدفع")}</h2>
              <div className="space-y-2">
                {user && (<label data-testid="wallet-method" className={`flex items-center justify-between gap-3 p-4 rounded-xl cursor-pointer border transition ${payWithWallet ? "border-primary bg-primary/10" : "border-border bg-surface-2 hover:border-primary/50"}`}>
                    <div className="flex min-w-0 items-center gap-3">
                      <input type="checkbox" checked={payWithWallet} onChange={(e) => setUseBalance(e.target.checked)} className="accent-primary"/>
                      <div className="w-10 h-10 shrink-0 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-primary"><Wallet className="w-5 h-5"/></div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm">{t("الدفع من رصيدي")}</div>
                        <div className="text-xs text-muted-foreground">{t("رصيدك الحالي")}: {wallet.data ? formatIQD(wallet.data.balance) : "—"}</div>
                      </div>
                    </div>
                  </label>)}
                {needsTransfer && paymentMethods.map((m) => (<label key={m.id} className={`flex items-center justify-between gap-3 p-4 rounded-xl cursor-pointer border transition ${methodId === m.id ? "border-primary bg-primary/10" : "border-border bg-surface-2 hover:border-primary/50"}`}>
                    <div className="flex items-center gap-3">
                      <input type="radio" name="method" checked={methodId === m.id} onChange={() => setMethodId(m.id)} className="accent-primary"/>
                      {m.image_url ? (<img loading="lazy" decoding="async" src={m.image_url} alt={t(m.name ?? "")} className="w-10 h-10 rounded-lg object-cover border border-border"/>) : (<div className="w-10 h-10 rounded-lg bg-primary/15 border border-primary/30 flex items-center justify-center text-lg">💳</div>)}
                      <div>
                        <div className="font-bold text-sm">{t(m.name ?? "")}</div>
                        <div className="text-xs text-muted-foreground" dir="ltr">{m.number}</div>
                      </div>
                    </div>
                    {m.tax ? (<span className="text-[10px] px-2 py-1 rounded-md bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 font-bold">{t(" + \u0636\u0631\u064A\u0628\u0629 ")}{Math.round(m.tax * 100)}%
                      </span>) : null}
                  </label>))}
              </div>

              {payWithWallet && <p data-testid="wallet-ok" className="mt-4 rounded-xl border border-primary/30 bg-primary/5 p-3 text-sm">
                {walletOnly ? t("ينخصم مبلغ الطلب من رصيدك مباشرة، بدون تحويل ولا إيصال.") : t("ينخصم رصيدك المتاح من الطلب، وتدفع الباقي بوسيلة الدفع المختارة وترفق إيصال الباقي.")}
              </p>}
              {selected && (<div className="mt-4 p-4 rounded-xl bg-surface-2 border border-primary/30 space-y-3">
                  <div className="text-xs text-muted-foreground">{t("حوّل المبلغ إلى:")} <b data-testid="transfer-amount" className="text-primary">{formatIQD(balancePayment.remaining)}</b></div>
                  <div className="flex items-center gap-3">
                    {selected.image_url && (<img loading="lazy" decoding="async" src={selected.image_url} alt="" className="w-12 h-12 rounded-lg object-cover border border-border"/>)}
                    <div className="flex-1 min-w-0">
                      <div className="font-black text-primary">{t(selected.name ?? "")}</div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-base font-black tracking-wide" dir="ltr">{selected.number}</span>
                        <button type="button" onClick={() => copyNumber(selected.number)} className="inline-flex items-center gap-1.5 text-sm min-h-10 px-3 rounded-lg bg-primary text-primary-foreground font-bold">
                          <Copy className="w-4 h-4"/>{t("نسخ الرقم")}</button>
                      </div>
                    </div>
                  </div>
                  {selected.note && (<div className="text-xs text-yellow-400">📌 {t(selected.note)}</div>)}
                  {selected.barcode_url && (<div data-testid="payment-barcode" className="border-t border-border pt-4 text-center space-y-2">
                    <p className="font-bold text-sm">{t("امسح الباركود للدفع")}</p>
                    <a href={selected.barcode_url} target="_blank" rel="noopener noreferrer" className="block mx-auto w-full max-w-64" aria-label={t("فتح صورة الباركود بحجم كامل")}>
                      <img src={selected.barcode_url} alt={t("باركود الدفع") + " — " + t(selected.name)} width={256} height={256} loading="lazy" decoding="async" className="aspect-square w-full rounded-xl bg-white p-3 object-contain"/>
                    </a>
                    <p className="text-xs text-muted-foreground">{t("اضغط على الصورة لفتحها بحجم كامل، ثم أرفق إيصال الدفع بعد التحويل.")}</p>
                  </div>)}
                </div>)}
            </div>

            <div className={!needsTransfer ? "hidden" : "card-neon rounded-2xl p-5"}>
              <h2 className="font-black mb-1 flex items-center gap-2"><span className="inline-flex w-7 h-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-black">3</span>{t("أرفق إيصال الدفع")}</h2>
              <p className="text-xs text-muted-foreground mb-3">{t(" \u0645\u0637\u0644\u0648\u0628\u0629 \u0644\u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0637\u0644\u0628 \u2014 \u0645\u0646 \u0627\u0644\u0627\u0633\u062A\u0648\u062F\u064A\u0648 \u0623\u0648 \u0627\u0644\u0645\u0644\u0641\u0627\u062A. ")}</p>
              <label className="block cursor-pointer">
                <input type="file" accept="image/*" className="hidden" onChange={(e) => setProof(e.target.files?.[0] || null)}/>
                <div className={`border-2 border-dashed rounded-xl p-8 text-center transition ${proof ? "border-green-500/50 bg-green-500/5" : "border-border hover:border-primary/50"}`}>
                  {proof ? (<div className="flex flex-col items-center gap-2">
                      <Check className="w-8 h-8 text-green-400"/>
                      <div className="font-bold text-sm">{t(proof.name ?? "")}</div>
                      <div className="text-xs text-muted-foreground">{t("\u0627\u0636\u063A\u0637 \u0644\u0644\u062A\u063A\u064A\u064A\u0631")}</div>
                    </div>) : (<div className="flex flex-col items-center gap-2">
                      <Upload className="w-8 h-8 text-muted-foreground"/>
                      <div className="font-bold text-sm">{t("\u0627\u0636\u063A\u0637 \u0644\u0631\u0641\u0639 \u0627\u0644\u0635\u0648\u0631\u0629")}</div>
                      <div className="text-xs text-muted-foreground">PNG / JPG</div>
                    </div>)}
                </div>
              </label>
            </div>
          </div>

          <aside className="card-neon min-w-0 rounded-2xl p-5 h-fit lg:sticky lg:top-24">
            <h2 className="font-black text-lg mb-4">{t("\u0645\u0644\u062E\u0635 \u0627\u0644\u0637\u0644\u0628")}</h2>
            <div className="space-y-2 mb-4 max-h-64 overflow-y-auto">
              {items.map((i) => (<div key={i.product.id} className="flex justify-between text-xs">
                  <span className="line-clamp-1 flex-1 ml-2">{t(i.product.name ?? "")} × {i.qty}</span>
                  <span className="font-bold shrink-0">{formatIQD(i.product.price * i.qty)}</span>
                </div>))}
            </div>
            <DiscountInput methodId={selected?.id ?? null} onQuote={handleQuote}/>
            <div className="space-y-2 text-sm pt-3 border-t border-border">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t("\u0627\u0644\u0645\u062C\u0645\u0648\u0639")}</span>
                <span className="font-bold">{formatIQD(subtotal)}</span>
              </div>
              {discount > 0 && <div className="flex justify-between text-primary"><span>{t("الخصم")} <b dir="auto">{discountCode}</b></span><span>−{formatIQD(discount)}</span></div>}
              {tax > 0 && (<div className="flex justify-between text-yellow-400">
                  <span>{t("\u0636\u0631\u064A\u0628\u0629")}</span>
                  <span className="font-bold">{formatIQD(tax)}</span>
                </div>)}
            </div>
            <div className="flex justify-between text-lg font-black mt-3 pt-3 border-t border-border">
              <span>{t("\u0627\u0644\u0625\u062C\u0645\u0627\u0644\u064A")}</span>
              <span className="text-primary text-glow">{formatIQD(total)}</span>
            </div>
            {payWithWallet && <div className="mt-3 space-y-2 text-sm border-t border-border pt-3" data-testid="wallet-breakdown">
              <div className="flex justify-between"><span>{t("المدفوع من الرصيد")}</span><b>{formatIQD(balancePayment.applied)}</b></div>
              <div className="flex justify-between text-primary"><span>{t("المتبقي للدفع")}</span><b>{formatIQD(balancePayment.remaining)}</b></div>
            </div>}
            <button type="submit" disabled={submitting || Boolean(discountCode && quote?.code !== discountCode) || (payWithWallet && !wallet.data)} className="mt-5 w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-bold text-base btn-glow disabled:opacity-60">
              {submitting ? t("جاري الإرسال…") : t("إتمام الطلب")}
            </button>
          </aside>
        </form>
      </Container>
    </Layout>);
}
