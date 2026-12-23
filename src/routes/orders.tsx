import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { useMyOrderIds, useReviewedOrders, STATUS_AR, STATUS_STYLES } from "@/lib/cart";
import { formatIQD } from "@/lib/data";
import { PackageOpen, KeyRound, Copy, Star, X, ListChecks, Check, XCircle, ChevronDown } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { cloud as supabase } from "@/lib/cloud-client";
import { useSession } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { toast } from "sonner";
import { OrderPushBanner } from "@/components/OrderPushBanner";
import { orderLinkSearch } from "@/lib/order-status-push";
import { useQuery } from "@tanstack/react-query";
import { completedOrderCollapseDelay, parseSubscriptionFields } from "@/lib/order-display";
export const Route = createFileRoute("/orders")({
    head: () => ({ meta: [{ title: "طلباتي — FPI STOR" },{name:"description", content:"Manage your FPI STOR orders and account."},{property:"og:title", content:"طلباتي — FPI STOR"},{property:"og:description", content:"Manage your FPI STOR orders and account."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}] }),
    validateSearch: orderLinkSearch,
    component: OrdersPage,
});
type DeliveredAccount = {
    product_name?: string | null;
    email?: string | null;
    password?: string | null;
    profile?: string | null;
    details?: string | null;
};
async function copyText(value: string): Promise<boolean> {
    try {
        await navigator.clipboard.writeText(value);
        return true;
    }
    catch {
        // Clipboard API can be unavailable (older WebViews / no permission):
        // fall back to a temporary textarea + execCommand.
        try {
            const area = document.createElement("textarea");
            area.value = value;
            area.style.position = "fixed";
            area.style.opacity = "0";
            document.body.appendChild(area);
            area.focus();
            area.select();
            const ok = document.execCommand("copy");
            area.remove();
            return ok;
        }
        catch {
            return false;
        }
    }
}
function CopyRow({ label, value, ltr, copiedLabel }: { label: string; value: string; ltr?: boolean; copiedLabel?: string }) {
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
    useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
    const onCopy = async () => {
        if (await copyText(value)) {
            setCopied(true);
            toast.success(copiedLabel || t("تم النسخ"));
            if (timer.current) clearTimeout(timer.current);
            timer.current = setTimeout(() => setCopied(false), 2000);
        }
        else {
            toast.error(t("تعذّر النسخ — اضغط مطولاً على النص لنسخه"));
        }
    };
    return (<button type="button" aria-label={`${t("نسخ")} ${label}`} onClick={onCopy} className="w-full grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 min-h-[52px] px-3.5 py-2.5 rounded-xl bg-surface-2 border border-primary/25 text-start active:scale-[0.99] transition">
      <span className="min-w-0">
        <span className="block text-xs font-bold text-primary">{label}</span>
        <span dir={ltr ? "ltr" : "auto"} className="block text-[15px] leading-6 font-bold font-mono break-all text-right select-all">{value}</span>
      </span>
      <span className={cn("shrink-0 inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-md border font-bold", copied ? "bg-green-500/15 text-green-400 border-green-500/40" : "bg-primary/15 text-primary border-primary/30")}>
        {copied ? <Check className="w-3.5 h-3.5"/> : <Copy className="w-3.5 h-3.5"/>}{copied ? t("اننسخ") : t("نسخ")}
      </span>
    </button>);
}
function InfoRow({ label, value }: { label: string; value: string }) {
    // Profile/PIN is information only (owner's call): plain display, no tap-to-copy.
    return (<div className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-surface-2/60 border border-border text-start">
      <span className="block text-xs font-bold text-primary">{label}</span>
      <span dir="auto" className="block text-[15px] leading-6 font-bold break-words text-start">{value}</span>
    </div>);
}
type OrderRow = {
    id: string;
    customer_name: string;
    customer_phone: string;
    customer_email: string | null;
    total: number;
    status: string;
    subscription_info: string | null;
    subscription_image_url: string | null;
    subscription_image_urls: string[] | null;
    rejection_reason: string | null;
    delivered_accounts?: DeliveredAccount[] | null;
    reviewed?: boolean;
    created_at: string;
    items: {
        product_name: string;
        quantity: number;
        unit_price: number;
    }[];
};
function OrdersPage() {
    useLanguage();
    const ids = useMyOrderIds((s) => s.ids);
    const tokens = useMyOrderIds((s) => s.tokens);
    const uid = useSession((s) => s.user?.id ?? null);
    const sessionReady = useSession((s) => s.ready);
    const [reviewOrder, setReviewOrder] = useState<OrderRow | null>(null);
    const inAppEnabled = useCatalog((s) => s.settings["notify_customer_inapp"] !== "false");
    const prevStatuses = useRef<Record<string, string>>({});
    const { orderId } = Route.useSearch();
    const [highlight, setHighlight] = useState<string | null>(null);
    const focused = useRef<string | null>(null);
    // فتح الصفحة من إشعار: انتقل لبطاقة الطلب وميّزها لحظات
    const fetchOrders = async (): Promise<OrderRow[]> => {
        // اجمع طلبات هذا الحساب (إن كان مسجّلاً) مع الطلبات المحفوظة محلياً
        let allIds = [...ids];
        const myTokens = Object.values(tokens || {});
        try {
            const { data: sess } = await supabase.auth.getSession();
            const uid = sess.session?.user?.id;
            if (uid) {
                // ربط طلبات الضيف المحفوظة محلياً بحساب الزبون (مرة واحدة)
                if (ids.length > 0) {
                    await supabase.rpc("claim_my_orders" as any, { _ids: ids, _tokens: myTokens });
                }
                // ربط طلبات الضيف المطابقة لإيميل/هاتف الحساب — حتى تظهر الطلبات من أي جهاز
                await supabase.rpc("claim_my_orders_by_contact" as any).then(() => { }, () => { });
                const { data: owned, error: ownedError } = await (supabase.from as any)("orders").select("id").eq("user_id", uid);
                if (ownedError) throw ownedError;
                const ownedIds = ((owned as any[]) || []).map((r) => r.id as string);
                allIds = Array.from(new Set([...ownedIds, ...ids]));
            }
        }
        catch (error) {
            if (ids.length === 0) throw error;
        }
        if (allIds.length === 0) {
            return [];
        }
        await supabase.rpc("auto_advance_pending_orders" as any).then(() => { }, () => { });
        const { data, error } = await supabase.rpc("get_orders_by_ids" as any, { _ids: allIds, _tokens: myTokens });
        if (error) throw error;
        return ((data as any[]) || []) as OrderRow[];
    };
    const { data: orders = [], isPending: loading, isError, refetch } = useQuery({
        queryKey: ["customer-orders", uid, ids, tokens],
        queryFn: fetchOrders,
        enabled: sessionReady,
        retry: 2,
        retryDelay: (attempt) => Math.min(500 * 2 ** attempt, 2000),
        refetchInterval: 5000,
        refetchOnWindowFocus: true,
        refetchOnReconnect: true,
    });
    const hasTarget = !!orderId && orders.some((o) => o.id === orderId);
    useEffect(() => {
        if (!orderId || !hasTarget || focused.current === orderId) return;
        focused.current = orderId;
        setHighlight(orderId);
        document.getElementById(`order-${orderId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
        const timer = setTimeout(() => setHighlight(null), 6000);
        return () => clearTimeout(timer);
    }, [orderId, hasTarget]);
    useEffect(() => {
        // إشعارات داخل الموقع عند تغيّر حالة الطلب (تُفعَّل من لوحة التحكم)
        if (inAppEnabled) {
            for (const o of orders) {
                const prev = prevStatuses.current[o.id];
                if (prev && prev !== o.status) {
                    toast.info(t(o.status === "completed"
                        ? `تم تسليم طلبك #${o.id.slice(0, 8).toUpperCase()} — تفقّد تفاصيل الاشتراك`
                        : `تم تحديث حالة طلبك #${o.id.slice(0, 8).toUpperCase()}: ${STATUS_AR[o.status] || o.status}`));
                }
            }
        }
        prevStatuses.current = Object.fromEntries(orders.map((o) => [o.id, o.status]));
    }, [orders, inAppEnabled]);
    if (loading)
        return <Layout><Container className="py-20 text-center text-muted-foreground">{t("\u062C\u0627\u0631\u064A \u0627\u0644\u062A\u062D\u0645\u064A\u0644\u2026")}</Container></Layout>;
    if (isError && orders.length === 0)
        return <Layout><Container className="py-20 text-center"><p className="mb-4">{t("فشل جلب الطلبات")}</p><button type="button" onClick={() => refetch()} className="px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold">{t("إعادة المحاولة")}</button></Container></Layout>;
    if (orders.length === 0)
        return (<Layout>
        <Container className="py-20 text-center">
          <PackageOpen className="w-16 h-16 mx-auto text-muted-foreground mb-4"/>
          <h1 className="text-2xl font-black mb-2">{t("\u0644\u0627 \u062A\u0648\u062C\u062F \u0637\u0644\u0628\u0627\u062A \u0628\u0639\u062F")}</h1>
          <p className="text-muted-foreground mb-6">{t("\u0627\u0628\u062F\u0623 \u0627\u0644\u062A\u0633\u0648\u0642 \u0648\u0627\u0633\u062A\u0645\u062A\u0639 \u0628\u0623\u0641\u0636\u0644 \u0627\u0644\u0639\u0631\u0648\u0636")}</p>
          <Link to="/" className="inline-block px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold btn-glow">{t("\u062A\u0635\u0641\u062D \u0627\u0644\u0645\u062A\u062C\u0631")}</Link>
        </Container>
      </Layout>);
    return (<Layout>
      <Container className="py-10">
        <h1 className="text-3xl font-black mb-6">{t("\u0637\u0644\u0628\u0627\u062A\u064A")}</h1>
        <OrderPushBanner orderIds={orders.map((o) => o.id)}/>
        <div className="space-y-4">
          {orders.map((o) => (<OrderCard key={o.id} o={o} highlight={highlight === o.id} onReview={() => setReviewOrder(o)}/>))}
        </div>
      </Container>
      {reviewOrder && (<ReviewModal order={reviewOrder} onClose={() => setReviewOrder(null)}/>)}
    </Layout>);
}
const ORDER_STEPS = [
    { key: "pending", label: "قيد التنفيذ" },
    { key: "processing", label: "جاري التجهيز" },
    { key: "completed", label: "مكتمل" },
];
/** أفقي: الخطوات المنجزة بالأحمر مع علامة صح، والحالية تنبض خفيف. */
function OrderStepper({ status }: {
    status: string;
}) {
    useLanguage();
    const finished = status === "completed";
    const found = ORDER_STEPS.findIndex((s) => s.key === status);
    const idx = found === -1 ? 0 : found;
    return (<ol className="flex items-start w-full mb-4" aria-label={t("مراحل الطلب")}>
      {ORDER_STEPS.map((s, i) => {
            useLanguage();
            const done = finished || i < idx;
            const active = !finished && i === idx;
            const last = i === ORDER_STEPS.length - 1;
            return (<li key={s.key} className={cn("flex items-start", last ? "" : "flex-1")}>
            <div className="flex flex-col items-center gap-1.5 shrink-0">
              <span aria-current={active ? "step" : undefined} className={cn("w-8 h-8 rounded-full border flex items-center justify-center text-xs font-black transition-colors", done && "bg-primary text-primary-foreground border-primary", active && "bg-primary/15 text-primary border-primary animate-step-pulse", !done && !active && "bg-surface-2 text-muted-foreground border-border")}>
                {done ? <Check className="w-4 h-4" strokeWidth={3}/> : i + 1}
              </span>
              <span className={cn("text-[10px] sm:text-xs font-bold whitespace-nowrap", done ? "text-primary" : active ? "text-foreground" : "text-muted-foreground")}>
                {t(s.label ?? "")}
              </span>
            </div>
            {!last && (<div className={cn("flex-1 h-0.5 mt-[15px] mx-1 rounded-full transition-colors", done ? "bg-primary" : "bg-border")}/>)}
          </li>);
        })}
    </ol>);
}
/** شارة حمراء واضحة + سبب الرفض بدل الخطوات. */
function RejectedBanner({ reason }: {
    reason: string | null;
}) {
    useLanguage();
    const text = (reason || "").trim();
    return (<div className="mb-4 rounded-xl border-2 border-destructive/60 bg-destructive/10 p-3 flex items-start gap-3">
      <XCircle className="w-6 h-6 text-destructive shrink-0 mt-0.5"/>
      <div className="min-w-0 flex-1">
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-destructive text-destructive-foreground px-3 py-1 text-xs font-black">
          <X className="w-3 h-3" strokeWidth={3}/>{t(" \u0637\u0644\u0628 \u0645\u0631\u0641\u0648\u0636 ")}</span>
        <div className="text-sm font-bold text-destructive mt-2 break-words">{t(" \u0633\u0628\u0628 \u0627\u0644\u0631\u0641\u0636: ")}{text || t("لم يُذكر سبب للرفض")}
        </div>
      </div>
    </div>);
}
const OrderCard = memo(function OrderCard({ o, onReview, highlight }: {
    o: OrderRow;
    highlight?: boolean;
    onReview: () => void;
}) {
    useLanguage();
    const reviewedIds = useReviewedOrders((s) => s.ids);
    const [collapsed, setCollapsed] = useState(false);
    const [showSteps, setShowSteps] = useState(false);
    useEffect(() => {
        const delay = completedOrderCollapseDelay(o.status);
        if (delay === null) return;
        setCollapsed(false);
        const timer = setTimeout(() => { setCollapsed(true); setShowSteps(false); }, delay);
        return () => clearTimeout(timer);
    }, [o.status]);
    // طلب مفتوح من إشعار يظهر مفتوحاً دائماً
    useEffect(() => { if (highlight) setCollapsed(false); }, [highlight]);
    const catalogProducts = useCatalog((s) => s.products);
    const alreadyReviewed = o.reviewed === true || reviewedIds.includes(o.id);
    const images = (o.subscription_image_urls && o.subscription_image_urls.length > 0)
        ? o.subscription_image_urls
        : (o.subscription_image_url ? [o.subscription_image_url] : []);
    const accounts = (Array.isArray(o.delivered_accounts) ? o.delivered_accounts : [])
        .filter((a) => a && (a.email || a.password || a.profile || a.details));
    const legacyFields = accounts.length === 0 ? parseSubscriptionFields(o.subscription_info) : {};
    const activations = o.items
        .map((i) => {
        const p = catalogProducts.find((cp) => cp.name === i.product_name);
        if (!p)
            return null;
        const steps = (p.activationInstructions || "").trim();
        const imgs = p.activationImages || [];
        if (!steps && imgs.length === 0)
            return null;
        return { name: i.product_name, steps, imgs };
    })
        .filter(Boolean) as {
        name: string;
        steps: string;
        imgs: string[];
    }[];
    return (<div id={`order-${o.id}`} data-highlight={highlight ? "true" : undefined} className={cn("card-neon rounded-2xl p-5 scroll-mt-24 transition-shadow duration-500", highlight && "ring-2 ring-primary shadow-lg shadow-primary/40")}>
      <div data-testid="order-header" onClick={() => setCollapsed((v) => !v)} className={cn("grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 cursor-pointer", !collapsed && "mb-4")}>
        <div className="min-w-0">
          <button type="button" dir="ltr" aria-label={t("نسخ رقم الطلب")} onClick={async (e) => {
            e.stopPropagation();
            const number = o.id.slice(0, 8).toUpperCase();
            try {
                await navigator.clipboard.writeText(number);
                toast.success(t("تم نسخ رقم الطلب"));
            }
            catch {
                toast.error(t("تعذّر النسخ"));
            }
        }} className="font-black text-lg inline-flex items-center gap-1.5 hover:text-primary transition-colors">
            #{o.id.slice(0, 8).toUpperCase()}
            <Copy className="w-4 h-4 text-muted-foreground"/>
          </button>
          <div className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString(locale())}</div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span data-testid="order-status" className={`text-xs px-3 py-1.5 rounded-lg border font-bold ${STATUS_STYLES[o.status] || ""}`}>
            {t((STATUS_AR[o.status] || o.status) ?? "")}
          </span>
          <button type="button" aria-expanded={!collapsed} aria-controls={`order-body-${o.id}`} aria-label={collapsed ? t("عرض تفاصيل الطلب") : t("طي الطلب")} onClick={(e) => { e.stopPropagation(); setCollapsed((v) => !v); }} className="w-9 h-9 rounded-lg border border-border bg-surface-2 inline-flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
            <ChevronDown className={cn("w-4 h-4 transition-transform duration-200", !collapsed && "rotate-180")}/>
          </button>
        </div>
      </div>

      {!collapsed && (<div id={`order-body-${o.id}`}>
      {o.status === "cancelled"
            ? <RejectedBanner reason={o.rejection_reason}/>
            : o.status !== "completed" && <OrderStepper status={o.status}/>}

      <div className="space-y-2 mb-4">
        {o.items.map((i, idx) => (<div key={idx} className="flex items-center gap-3 text-sm">
            <div className="flex-1 line-clamp-1">{t(i.product_name ?? "")}</div>
            <div className="text-muted-foreground">× {i.quantity}</div>
            <div className="font-bold shrink-0">{formatIQD(i.unit_price * i.quantity)}</div>
          </div>))}
      </div>

      {o.status === "completed" && (o.subscription_info || accounts.length > 0 || images.length > 0) && (<div className="mb-4 p-4 rounded-xl border border-green-500/40 bg-green-500/5 space-y-3">
          <div className="flex items-center gap-2 text-green-400 font-bold text-sm">
            <KeyRound className="w-4 h-4"/>{t(" \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 ")}</div>
          {accounts.length > 0 ? (<div className="space-y-3">
              {accounts.map((a, i) => (<div key={i} className="space-y-1.5">
                  {(accounts.length > 1 || o.items.length > 1) && (<div className="text-xs font-bold text-muted-foreground">
                      {t(a.product_name ?? "")}{accounts.length > 1 ? ` — ${i + 1}` : ""}
                    </div>)}
                  {a.email && <CopyRow label={t("الإيميل")} value={a.email} ltr copiedLabel={t("اننسخ الإيميل")}/>}
                  {a.password && <CopyRow label={t("الباسورد")} value={a.password} ltr copiedLabel={t("اننسخ الباسورد")}/>}
                  {a.profile && <InfoRow label={t("البروفايل")} value={a.profile}/>}
                  {a.details && <CopyRow label={t("معلومات الاشتراك")} value={a.details} ltr/>}
                </div>))}
            </div>) : o.subscription_info && (<div className="space-y-1.5">
              {legacyFields.email && <CopyRow label={t("الإيميل")} value={legacyFields.email} ltr copiedLabel={t("اننسخ الإيميل")}/>}
              {legacyFields.password && <CopyRow label={t("الباسورد")} value={legacyFields.password} ltr copiedLabel={t("اننسخ الباسورد")}/>}
              {legacyFields.profile && <InfoRow label={t("البروفايل")} value={legacyFields.profile}/>}
              <pre dir="ltr" className="text-xs whitespace-pre-wrap break-words bg-surface-2 rounded-lg p-3 font-mono select-all">
                {o.subscription_info}
              </pre>
              <button onClick={async () => { if (await copyText(o.subscription_info || "")) toast.success(t("تم النسخ")); else toast.error(t("تعذّر النسخ — اضغط مطولاً على النص لنسخه")); }} className="inline-flex items-center gap-1 min-h-11 text-xs px-3 py-1.5 rounded-lg bg-primary/15 text-primary border border-primary/30 font-bold">
                <Copy className="w-3.5 h-3.5"/>{t("نسخ الكل")}</button>
            </div>)}
          {images.length > 0 && (<div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {images.map((u, i) => (<a key={i} href={u} target="_blank" rel="noreferrer" className="block">
                  <img loading="lazy" decoding="async" src={u} alt={t(`مرفق ${i + 1}`)} className="w-full h-32 rounded-lg border border-border object-cover bg-surface-2"/>
                </a>))}
            </div>)}
          {!alreadyReviewed && (<div className="mt-3 p-3 rounded-xl border border-yellow-500/40 bg-yellow-500/5">
              <div className="text-sm font-bold text-yellow-300 mb-2">{t("\u2B50 \u0627\u0644\u0631\u062C\u0627\u0621 \u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u062E\u062F\u0645\u0629")}</div>
              <button onClick={onReview} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-yellow-500 text-black font-bold text-sm">
                <Star className="w-4 h-4 fill-current"/>{t(" \u0642\u064A\u0651\u0645 \u0627\u0644\u0622\u0646 ")}</button>
            </div>)}
          {alreadyReviewed && (<div className="text-xs text-green-400">{t("\u2713 \u0634\u0643\u0631\u0627\u064B \u0644\u062A\u0642\u064A\u064A\u0645\u0643")}</div>)}
        </div>)}

      {o.status === "completed" && activations.length > 0 && (<div className="mb-4">
          <button type="button" aria-expanded={showSteps} aria-controls={`order-steps-${o.id}`} onClick={() => setShowSteps((v) => !v)} className="w-full min-h-11 px-4 rounded-xl border border-primary/40 bg-primary/5 text-primary font-bold text-sm grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-start">
            <ListChecks className="w-4 h-4"/>
            <span>{showSteps ? t("إخفاء خطوات التفعيل") : t("عرض خطوات التفعيل")}</span>
            <ChevronDown className={cn("w-4 h-4 transition-transform duration-200", showSteps && "rotate-180")}/>
          </button>
          {showSteps && (<div id={`order-steps-${o.id}`} className="mt-2 p-4 rounded-xl border border-primary/40 bg-primary/5 space-y-4">
          {activations.map((a, idx) => (<div key={idx} className="space-y-2">
              <div className="font-bold text-sm">{t(a.name ?? "")}</div>
              {a.steps && (<div className="text-xs leading-6 whitespace-pre-wrap bg-surface-2 rounded-lg p-3">{t(a.steps ?? "")}</div>)}
              {a.imgs.length > 0 && (<div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {a.imgs.map((u, i) => (<a key={i} href={u} target="_blank" rel="noreferrer" className="block">
                      <img loading="lazy" decoding="async" src={u} alt={t(`خطوة ${i + 1}`)} className="w-full h-32 rounded-lg border border-border object-cover bg-surface-2"/>
                    </a>))}
                </div>)}
            </div>))}
          </div>)}
        </div>)}

      {o.status === "pending" && (<div className="mb-4 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30 text-xs text-yellow-300">{t(" \u23F3 \u0637\u0644\u0628\u0643 \u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629. \u0633\u064A\u062A\u0645 \u0625\u0631\u0633\u0627\u0644 \u0645\u0639\u0644\u0648\u0645\u0627\u062A \u0627\u0644\u0627\u0634\u062A\u0631\u0627\u0643 \u0647\u0646\u0627 \u0641\u0648\u0631 \u0625\u0643\u0645\u0627\u0644 \u0627\u0644\u0637\u0644\u0628. ")}</div>)}

      <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="text-muted-foreground">{t("\u0627\u0644\u0627\u0633\u0645: ")}<span className="text-foreground font-bold">{o.customer_name}</span></div>
        <div className="font-black text-lg text-primary">{formatIQD(o.total)}</div>
      </div>
      </div>)}
    </div>);
});
function ReviewModal({ order, onClose }: {
    order: OrderRow;
    onClose: () => void;
}) {
    useLanguage();
    const products = useCatalog((s) => s.products);
    const refreshCatalog = useCatalog((s) => s.refresh);
    const markReviewed = useReviewedOrders((s) => s.markReviewed);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState("");
    // Default to first item's matching product
    const firstItemName = order.items[0]?.product_name || "";
    const matchedProduct = products.find((p) => p.name === firstItemName);
    const [productId, setProductId] = useState<string>(matchedProduct?.id || "");
    const [busy, setBusy] = useState(false);
    const submit = async () => {
        if (!comment.trim())
            return toast.error(t("اكتب تعليقاً"));
        setBusy(true);
        const { error } = await supabase.rpc("submit_review" as any, {
            _order_id: order.id,
            _product_id: productId || null,
            _rating: rating,
            _comment: comment.trim(),
            _guest_token: useMyOrderIds.getState().tokens?.[order.id] ?? null,
        });
        setBusy(false);
        if (error) {
            const msg = /duplicate|unique|already_reviewed/i.test(error.message)
                ? "تم تقييم هذا الطلب مسبقاً"
                : /row-level|not_allowed/i.test(error.message)
                    ? "التقييم متاح فقط للطلبات المكتملة"
                    : error.message;
            return toast.error(t("فشل إرسال التقييم: " + msg));
        }
        markReviewed(order.id);
        toast.success(t("شكراً لتقييمك!"));
        refreshCatalog();
        onClose();
    };
    const orderProducts = order.items
        .map((i) => products.find((p) => p.name === i.product_name))
        .filter(Boolean) as {
        id: string;
        name: string;
    }[];
    return (<div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-background border border-border rounded-2xl p-5 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-black text-lg">{t("\u062A\u0642\u064A\u064A\u0645 \u0627\u0644\u062E\u062F\u0645\u0629")}</h3>
          <button onClick={onClose} className="w-8 h-8 rounded-lg bg-surface-2"><X className="w-4 h-4 mx-auto"/></button>
        </div>
        <div className="space-y-4">
          <div>
            <label className="text-xs text-muted-foreground mb-2 block">{t("\u0627\u0644\u062A\u0642\u064A\u064A\u0645")}</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (<button key={n} type="button" onClick={() => setRating(n)}>
                  <Star className={`w-8 h-8 ${n <= rating ? "fill-yellow-500 text-yellow-500" : "text-muted-foreground"}`}/>
                </button>))}
            </div>
          </div>
          {orderProducts.length > 0 && (<div>
              <label className="text-xs text-muted-foreground mb-1 block">{t("\u0627\u0644\u0645\u0646\u062A\u062C (\u0627\u062E\u062A\u064A\u0627\u0631\u064A)")}</label>
              <select value={productId} onChange={(e) => setProductId(e.target.value)} className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-sm">
                <option value="">{t("\u2014 \u062A\u0642\u064A\u064A\u0645 \u0639\u0627\u0645 \u0644\u0644\u0645\u062A\u062C\u0631 \u2014")}</option>
                {orderProducts.map((p) => <option key={p.id} value={p.id}>{t(p.name ?? "")}</option>)}
              </select>
            </div>)}
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">{t("\u062A\u0639\u0644\u064A\u0642\u0643")}</label>
            <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={4} placeholder={t("شاركنا رأيك في الخدمة…")} className="w-full bg-surface-2 border border-border rounded-lg px-3 py-2 text-sm focus:border-primary outline-none"/>
          </div>
        </div>
        <div className="flex gap-2 mt-5">
          <button onClick={submit} disabled={busy} className="flex-1 py-2.5 rounded-lg bg-primary text-primary-foreground font-bold btn-glow disabled:opacity-60">
            {busy ? t("جاري الإرسال…") : t("إرسال التقييم")}
          </button>
          <button onClick={onClose} className="px-4 py-2.5 rounded-lg bg-surface-2 border border-border font-bold">{t("\u0625\u0644\u063A\u0627\u0621")}</button>
        </div>
      </div>
    </div>);
}
