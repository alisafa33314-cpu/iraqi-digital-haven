import { t, useLanguage } from "@/lib/i18n";
import entertainmentAsset from "@/assets/storefront-entertainment.png.asset.json";
import { useState, useMemo, useEffect, useRef } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { ProductFilters, EmptyProducts } from "@/components/ProductFilters";
import { listingSearch, filterProducts, durationOptions, type ListingSearch } from "@/lib/product-listing";
import { ProductCard } from "@/components/ProductCard";
import { CategoryCard } from "@/components/CategoryCard";
import { SkeletonGrid, SkeletonCards, productGrid } from "@/components/Skeleton";
import { reviews as staticReviews, listableProducts, discountPercent, availableFirst, type Product } from "@/lib/data";
import { useFavorites } from "@/lib/favorites";
import { useCatalog } from "@/lib/catalog";
import { Star, ShieldCheck, BadgeCheck, Zap, Flame, Percent, Heart, Crown, CreditCard, HelpCircle, ChevronDown, type LucideIcon } from "lucide-react";
import { HowToBuySection } from "@/components/HowToBuySection";
export const Route = createFileRoute("/")({
    head: () => ({
        meta: [
            { title: "FPI STOR | متجر اف بي اي - متجر رقمي عراقي" },
            { name: "description", content: "متجر FPI STOR (متجر اف بي اي) لبيع الاشتراكات الرقمية والحسابات والألعاب بأفضل الأسعار في العراق." },
            { name: "keywords", content: "fpistor, fpistor.com, FPI STOR, متجر اف بي اي, اف بي اي ستور, اشتراكات رقمية" },
            { property: "og:title", content: "FPI STOR | متجر اف بي اي - متجر رقمي عراقي" },
            { property: "og:description", content: "متجر FPI STOR (متجر اف بي اي) لبيع الاشتراكات الرقمية والحسابات والألعاب بأفضل الأسعار في العراق." },
            { property: "og:url", content: "https://fpistor.com/" },
        {property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}],
        links: [{ rel: "canonical", href: "https://fpistor.com/" }],
    }),
    validateSearch: listingSearch,
    component: Home,
});
function Home() {
    useLanguage();
    const [showAllReviews, setShowAllReviews] = useState(false);
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const ready = useCatalog((s) => s.ready);
    const catalogError = useCatalog((s) => s.error);
    const refreshCatalog = useCatalog((s) => s.refresh);
    const products = useCatalog((s) => s.products);
    const categories = useCatalog((s) => s.categories);
    const dbReviews = useCatalog((s) => s.reviews);
    const settings = useCatalog((s) => s.settings);
    const paymentMethods = useCatalog((s) => s.paymentMethods);
    const category = search.cat && categories.some((c) => c.slug === search.cat) ? search.cat : "all";
    const favIds = useFavorites((s) => s.ids);
    const listable = useMemo(() => listableProducts(products), [products]);
    const language = useLanguage((s) => s.language);
    const list = useMemo(() => filterProducts(products, categories, search), [products, categories, search, language]);
    const durations = useMemo(() => durationOptions(products), [products]);
    const updateFilters = (patch: ListingSearch) => { void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }); };
    const resetFilters = () => { void navigate({ to: ".", search: {}, replace: true, resetScroll: false }); };
    // Shelves use real numbers: completed sales and the saving against the old price.
    const best = useMemo(() => listable.filter((p) => (p.sold ?? 0) > 0).sort((a, b) => availableFirst(a, b) || (b.sold ?? 0) - (a.sold ?? 0)).slice(0, 4), [listable]);
    const offers = useMemo(() => listable.filter((p) => discountPercent(p) > 0).sort((a, b) => availableFirst(a, b) || discountPercent(b) - discountPercent(a)).slice(0, 8), [listable]);
    const favourites = useMemo(() => listable.filter((p) => favIds.includes(p.id)), [listable, favIds]);
    const totalSold = useMemo(() => listable.reduce((a, p) => a + (p.sold ?? 0), 0), [listable]);
    const avgRating = dbReviews.length ? dbReviews.reduce((a, r) => a + r.rating, 0) / dbReviews.length : 0;
    const title = category === "all" ? "كل المنتجات" : categories.find((c) => c.slug === category)?.name ?? "";
    // Category filter lives in the URL; choosing one scrolls to the product list.
    // Scroll only AFTER the filtered layout renders: filtering removes the shelves
    // above the products and shrinks the list, so scrolling immediately aims at
    // the products' old position and lands far below them (FAQ/reviews).
    const pendingJump = useRef(false);
    const scrollToProducts = () => document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
    const jump = (slug: string) => {
        if (slug === category) { scrollToProducts(); return; }
        pendingJump.current = true;
        updateFilters({ cat: slug === "all" ? undefined : slug });
    };
    useEffect(() => {
        if (!pendingJump.current) return;
        pendingJump.current = false;
        let inner = 0;
        const outer = requestAnimationFrame(() => { inner = requestAnimationFrame(scrollToProducts); });
        return () => { cancelAnimationFrame(outer); cancelAnimationFrame(inner); };
    }, [category]);
    const allReviews = useMemo(() => [
        ...dbReviews.map((r) => ({ name: r.customer_name, text: r.comment || "", rating: r.rating, product: r.product_name })),
        ...(dbReviews.length === 0 ? staticReviews.map((r) => ({ ...r, product: null as string | null })) : []),
    ].slice(0, 8), [dbReviews]);
    const displayedReviews = useMemo(() => (showAllReviews ? allReviews : allReviews.slice(0, 3)), [allReviews, showAllReviews]);
    return (<Layout filter={{ active: category, onChange: jump }}>
      {/* Banner: headline, actions and the three promises */}
      <section>
        <Container className="sm:px-6 pt-5 sm:pt-8">
          <div className="hero-panel hero-lux gold-frame relative overflow-hidden rounded-[2rem]">
            <div className="relative isolate px-6 pb-7 pt-10 sm:px-14 sm:py-20">
              <img src={`https://iraqi-digital-haven.lovable.app${entertainmentAsset.url}`} alt="" aria-hidden="true" width={1536} height={1024} fetchPriority="high" className="pointer-events-none absolute inset-0 -z-20 h-full w-full object-cover opacity-30" data-testid="welcome-background"/>
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-linear-to-l from-background/70 via-background/40 to-background/10"/>
              <span aria-hidden className="gold-ring -top-24 -end-24 h-72 w-72 opacity-60"/>
              <span aria-hidden className="gold-ring -bottom-32 -start-20 h-80 w-80 opacity-40" style={{ animationDirection: "reverse" }}/>
              {DUST.map((d, i) => (<span key={i} aria-hidden className="gold-dust" style={d}/>))}
              <p className="mb-4 flex items-center gap-2 text-[12px] font-semibold tracking-[0.35em] text-primary" dir="ltr"><Crown className="h-4 w-4"/>FPI STORE</p>
              <h1 className="max-w-xl text-[34px] font-extrabold leading-[1.25] tracking-tight sm:text-6xl sm:leading-[1.2]"><span className="gold-text">{t("اشتراكاتك الرقمية")}</span><br/>{t("بين إيديك")}</h1>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-foreground/80 sm:text-base">{t("منصات بث وألعاب وحسابات بأسعار واضحة بالدينار العراقي.")}</p>
              <div className="mt-7 flex gap-2.5">
                <button type="button" onClick={() => jump("all")} className="btn-glow h-12 flex-1 rounded-full bg-primary px-8 text-[15px] font-bold text-primary-foreground sm:flex-none">{t("تصفح المتجر")}</button>
                <Link to="/how-to-buy" className="glass-gold inline-flex h-12 flex-1 items-center justify-center rounded-full px-6 text-[15px] font-medium transition-colors duration-150 hover:bg-primary/10 sm:flex-none">{t("دليل الشراء")}</Link>
              </div>
            </div>
            <ul className="grid grid-cols-3 border-t border-border bg-background/30 text-[12px] sm:text-sm">
              {[
            { icon: Zap, label: t("تسليم فوري") },
            { icon: ShieldCheck, label: t("دفع آمن") },
            { icon: BadgeCheck, label: t("ضمان كامل") },
        ].map(({ icon: Icon, label }, k) => (<li key={label} className={`flex items-center justify-center gap-1.5 px-1 py-3.5 text-foreground/80 ${k ? "border-s border-border" : ""}`}>
                  <Icon className="h-3.5 w-3.5 shrink-0 text-primary"/>{label}
                </li>))}
            </ul>
          </div>
        </Container>
      </section>

      {/* Real store numbers + platform marquee (catalog data only) */}
      {ready && (<section className="pt-8">
        <Container className="sm:px-6">
          <dl className="glass-gold grid grid-cols-2 gap-y-4 rounded-3xl px-4 py-5 text-center sm:grid-cols-4">
            {[
              { v: listable.length, label: t("منتج رقمي") },
              { v: categories.length, label: t("قسم ومنصة") },
              ...(totalSold > 0 ? [{ v: totalSold, label: t("عملية شراء مكتملة") }] : []),
              ...(avgRating > 0 ? [{ v: avgRating.toFixed(1), label: t("متوسط تقييم العملاء") }] : []),
            ].map((x) => (<div key={x.label}>
              <dt className="order-2 mt-1 block text-xs text-muted-foreground">{x.label}</dt>
              <dd className="price gold-text text-2xl font-extrabold sm:text-3xl" dir="ltr">{x.v}</dd>
            </div>))}
          </dl>
          {categories.length > 0 && (<div className="mt-6 overflow-hidden" dir="ltr" aria-hidden="true">
            <div className="flex w-max animate-marquee gap-10 whitespace-nowrap text-sm font-semibold tracking-wide text-foreground/45">
              {[...categories, ...categories].map((c, i) => (<span key={i} dir="auto">{t(c.name ?? "")}<span className="ms-10 text-primary/70">◆</span></span>))}
            </div>
          </div>)}
        </Container>
      </section>)}

      {/* Categories */}
      <section className="pt-12">
        <Container className="sm:px-6">
          {catalogError && (<div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
              <span>{t(catalogError ?? "")}</span>
              <button type="button" onClick={() => refreshCatalog()} className="font-semibold text-primary hover:underline">{t(" \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 ")}</button>
            </div>)}
          <SectionHeader title={t("أقسام المتجر")}/>
          {!ready ? (<SkeletonCards count={4} className={categoryGrid}/>) : (<div className={categoryGrid}>
              {categories.map((c) => (<CategoryCard key={c.slug} category={c} onSelect={jump}/>))}
            </div>)}
        </Container>
      </section>

      {/* Promo banner */}
      {settings["promo_enabled"] !== "false" && (settings["promo_title"] || settings["promo_subtitle"]) && (<section className="pt-12">
          <Container>
            <div className="bg-brand text-primary-foreground rounded-3xl p-7 md:p-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="min-w-0">
                {settings["promo_subtitle"] && (<div className="opacity-85 text-sm font-semibold mb-2">{t(settings["promo_subtitle"])}</div>)}
                <div className="font-display text-2xl md:text-4xl font-extrabold leading-snug">
                  {t(settings["promo_title"] || "")}
                </div>
              </div>
              {settings["promo_cta_slug"] && (<Link to="/category/$slug" params={{ slug: settings["promo_cta_slug"] }} className="h-12 px-7 rounded-xl bg-primary-foreground text-primary font-extrabold shrink-0 inline-flex items-center justify-center transition-transform duration-150 hover:-translate-y-0.5">
                  {t(settings["promo_cta_label"] || "اطلب الآن")}
                </Link>)}
            </div>
          </Container>
        </section>)}

      {/* Shelves: only on the unfiltered home */}
      {ready && category === "all" && !search.q && !search.available && !search.sort && !search.duration && (<>
          <Shelf title={t("الأكثر مبيعاً")} icon={Flame} items={best} badge={t("الأكثر طلباً")}/>
          <Shelf title={t("العروض")} icon={Percent} items={offers}/>
          <Shelf title={t("المفضلة")} icon={Heart} items={favourites}/>
        </>)}

      {/* Products */}
      <section id="products" data-testid="store-listing" className="scroll-mt-32 py-12 sm:py-16">
        <Container className="sm:px-6">
          <SectionHeader title={t(title)} hint={ready ? `${list.length}${t(" \u0645\u0646\u062A\u062C")}` : undefined}/>
          <ProductFilters search={search} durations={durations} onChange={updateFilters} onReset={resetFilters}/>
          {!ready ? (<SkeletonGrid count={8}/>) : list.length === 0 ? (<EmptyProducts/>) : (<div className={productGrid}>
              {list.map((p) => (<ProductCard key={p.id} product={p}/>))}
            </div>)}
        </Container>
      </section>

      {/* Payment methods: names/images only, never account numbers */}
      {paymentMethods.length > 0 && (<section className="pt-12">
        <Container className="sm:px-6">
          <SectionHeader title={t("طرق الدفع")} icon={CreditCard}/>
          <ul className="flex flex-wrap gap-2.5">
            {paymentMethods.map((m) => (<li key={m.id} className="glass-gold flex items-center gap-2.5 rounded-full py-2 pe-5 ps-2.5 text-sm font-medium">
              {m.image_url ? (<img src={m.image_url} alt="" loading="lazy" className="h-7 w-7 rounded-full object-cover"/>) : (<CreditCard className="h-5 w-5 text-primary"/>)}
              {t(m.name ?? "")}
            </li>))}
          </ul>
        </Container>
      </section>)}

      <HowToBuySection />

      {/* FAQ */}
      <section className="py-12">
        <Container className="sm:px-6">
          <SectionHeader title={t("الأسئلة الشائعة")} icon={HelpCircle}/>
          <div className="grid gap-3 lg:grid-cols-2">
            {FAQ.map((f) => (<details key={f.q} className="card-neon group rounded-2xl px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 font-semibold [&::-webkit-details-marker]:hidden">{t(f.q)}<ChevronDown className="h-4 w-4 shrink-0 text-primary transition-transform duration-200 group-open:rotate-180"/></summary>
              <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{t(f.a)}</p>
            </details>))}
          </div>
        </Container>
      </section>

      {/* Reviews */}
      <section className="py-12 border-t border-border">
        <Container>
          <SectionHeader title={t("آراء عملائنا")} hint={t("ثقتك شرفنا")}/>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {displayedReviews.map((r, i) => (<div key={i} className="card-neon rounded-xl p-5">
                <div className="flex gap-1 mb-3">
                  {Array.from({ length: r.rating }).map((_, j) => (<Star key={j} className="w-3.5 h-3.5 fill-primary text-primary"/>))}
                </div>
                <p className="text-sm text-muted-foreground mb-4">
                  "{t(r.text ?? "")}"
                </p>
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 shrink-0 rounded-full bg-surface-2 border border-border-strong flex items-center justify-center font-semibold text-sm">
                    {r.name.charAt(0)}
                  </div>
                  <div className="text-sm font-semibold min-w-0">
                    {t(r.name ?? "")}
                    {r.product && (<span className="block text-[11px] font-normal text-muted-foreground">{t(" \u0642\u0627\u0645 \u0628\u0634\u0631\u0627\u0621: ")}<span className="text-foreground">{t(r.product)}</span>
                      </span>)}
                  </div>
                </div>
              </div>))}
          </div>
          <div className="text-center mt-6">
            <button type="button" onClick={() => setShowAllReviews(!showAllReviews)} className="h-10 px-5 border border-border-strong hover:bg-surface-2 rounded-lg text-sm font-medium transition-colors duration-150">
              {showAllReviews ? t("طي التقييمات 🔼") : t("عرض باقي التقييمات 🔽")}
            </button>
          </div>
        </Container>
      </section>
    </Layout>);
}
// Wide screens fit every category in full rows whatever their number.
const categoryGrid = "grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]";
// A row of cards: swipes sideways on phones, becomes a grid on wider screens.
function Shelf({ title, icon, items, badge }: { title: string; icon: LucideIcon; items: Product[]; badge?: string }) {
    if (!items.length) return null;
    return (<section className="pt-12">
      <Container className="sm:px-6">
        <SectionHeader title={title} icon={icon}/>
        <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto no-scrollbar px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {items.map((p) => (<div key={p.id} className="w-[62%] shrink-0 snap-start sm:w-auto"><ProductCard product={p} badge={badge}/></div>))}
        </div>
      </Container>
    </section>);
}
function SectionHeader({ title, hint, icon: Icon }: {
    title: string;
    hint?: string | undefined;
    icon?: LucideIcon;
}) {
    return (<div className="mb-4 flex items-end justify-between gap-4">
      <h2 className="flex min-w-0 items-center gap-2.5 text-2xl font-extrabold tracking-tight sm:text-[28px]">{Icon && <Icon className="h-[22px] w-[22px] shrink-0 text-primary"/>}<span className="truncate">{title}</span></h2>
      <span aria-hidden className="ornament-line hidden sm:block"/>
      {hint && <span className="price shrink-0 text-sm text-muted-foreground">{hint}</span>}
    </div>);
}

// Gold dust particles for the luxury hero (pure decoration).
const DUST = [
    { insetInlineStart: "12%", bottom: "6%", width: 5, height: 5, animationDuration: "11s" },
    { insetInlineStart: "26%", bottom: "2%", width: 3, height: 3, animationDuration: "14s", animationDelay: "2s" },
    { insetInlineStart: "58%", bottom: "8%", width: 4, height: 4, animationDuration: "12s", animationDelay: "1s" },
    { insetInlineStart: "74%", bottom: "3%", width: 6, height: 6, animationDuration: "16s", animationDelay: "3s" },
    { insetInlineStart: "88%", bottom: "10%", width: 3, height: 3, animationDuration: "10s", animationDelay: "0.5s" },
    { insetInlineStart: "42%", bottom: "4%", width: 3, height: 3, animationDuration: "15s", animationDelay: "4s" },
] as const;
const FAQ = [
    { q: "شلون أشتري اشتراك؟", a: "اختر المنتج، أضفه للسلة، كمّل الطلب، حوّل المبلغ بإحدى طرق الدفع، وارفع صورة الوصل. بعد التحقق يوصلك الاشتراك بقسم طلباتي." },
    { q: "شلون أستلم الاشتراك؟", a: "بعد تأكيد الدفع تظهر تفاصيل الاشتراك في طلباتي، وتگدر تنسخها مباشرة." },
    { q: "شنو طرق الدفع المتوفرة؟", a: "طرق الدفع العراقية المعروضة بالموقع، وتظهر لك تفاصيل التحويل عند إتمام الطلب." },
    { q: "إذا صارت مشكلة بالاشتراك؟", a: "تواصل ويانا واتساب من زر الدعم بالموقع، ونساعدك ضمن ضمان المتجر." },
];
