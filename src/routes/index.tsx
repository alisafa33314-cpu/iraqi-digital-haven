import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import { CategoryCard } from "@/components/CategoryCard";
import { SkeletonGrid, SkeletonCards } from "@/components/Skeleton";
import { reviews as staticReviews, listableProducts } from "@/lib/data";
import { useCatalog } from "@/lib/catalog";
import { ArrowLeft, Star, Shield, Clock, Zap } from "lucide-react";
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
    component: Home,
});
function Home() {
    useLanguage();
    const [showAllReviews, setShowAllReviews] = useState(false);
    const ready = useCatalog((s) => s.ready);
    const catalogError = useCatalog((s) => s.error);
    const refreshCatalog = useCatalog((s) => s.refresh);
    const products = useCatalog((s) => s.products);
    const categories = useCatalog((s) => s.categories);
    const storeImages = useCatalog((s) => s.storeImages);
    const dbReviews = useCatalog((s) => s.reviews);
    const settings = useCatalog((s) => s.settings);
    const featured = useMemo(() => listableProducts(products).filter((p) => p.isFeatured), [products]);
    const bestsellers = useMemo(() => featured.slice(0, 8), [featured]);
    const newArrivals = useMemo(() => featured.slice(0, 8), [featured]);
    const allReviews = useMemo(() => [
        ...dbReviews.map((r) => ({ name: r.customer_name, text: r.comment || "", rating: r.rating, product: r.product_name })),
        ...(dbReviews.length === 0 ? staticReviews.map((r) => ({ ...r, product: null as string | null })) : []),
    ].slice(0, 8), [dbReviews]);
    const displayedReviews = useMemo(() => (showAllReviews ? allReviews : allReviews.slice(0, 3)), [allReviews, showAllReviews]);
    return (<Layout>
      {/* Hero */}
      <section className="pt-4 md:pt-6">
        <Container>
          <div className="hero-panel relative overflow-hidden rounded-3xl border border-border-strong px-5 py-8 md:px-12 md:py-14 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] items-center">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-2 h-8 px-3 rounded-full bg-background/60 border border-border-strong text-xs font-semibold mb-5">
                <Zap className="w-3.5 h-3.5 text-primary"/>{t(" \u062A\u0633\u0644\u064A\u0645 \u0641\u0648\u0631\u064A \u2022 \u062E\u062F\u0645\u0629 24/7 ")}</div>
              <h1 className="text-4xl md:text-6xl leading-[1.25] mb-4">{t(" \u0645\u062A\u062C\u0631\u0643 \u0627\u0644\u0631\u0642\u0645\u064A ")}<br />
                <span className="text-primary">{t("\u0641\u064A \u0627\u0644\u0639\u0631\u0627\u0642")}</span>
              </h1>
              <p className="text-muted-foreground text-base md:text-lg mb-7 max-w-xl">{t(" \u0627\u0634\u062A\u0631\u0627\u0643\u0627\u062A\u060C \u062D\u0633\u0627\u0628\u0627\u062A\u060C \u0623\u0644\u0639\u0627\u0628\u060C \u0643\u0641\u062A \u0643\u0627\u0631\u062F \u0648\u062E\u062F\u0645\u0627\u062A \u0630\u0643\u0627\u0621 \u0627\u0635\u0637\u0646\u0627\u0639\u064A \u2014 \u0628\u0627\u0644\u062F\u064A\u0646\u0627\u0631 \u0627\u0644\u0639\u0631\u0627\u0642\u064A \u0648\u0628\u0623\u0641\u0636\u0644 \u0627\u0644\u0623\u0633\u0639\u0627\u0631. ")}</p>
              <div className="flex flex-wrap gap-3">
                <Link to="/categories" className="h-12 px-6 rounded-xl bg-primary text-primary-foreground font-bold btn-glow inline-flex items-center gap-2">{t(" \u062A\u0635\u0641\u062D \u0627\u0644\u0645\u062A\u062C\u0631 ")}<ArrowLeft className="w-4 h-4 ltr:rotate-180"/>
                </Link>
                <Link to="/how-to-buy" className="h-12 px-6 rounded-xl bg-background/60 border border-border-strong font-bold inline-flex items-center hover:border-primary/60 transition-colors duration-150">{t(" \u062F\u0644\u064A\u0644 \u0627\u0644\u0634\u0631\u0627\u0621 ")}</Link>
              </div>
              <ul className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
                {[
            { icon: Clock, label: t("تسليم فوري") },
            { icon: Shield, label: t("دفع آمن") },
            { icon: Star, label: t("خدمة موثوقة") },
        ].map(({ icon: Icon, label }) => (<li key={label} className="inline-flex items-center gap-1.5">
                    <Icon className="w-4 h-4 text-primary shrink-0"/>{label}
                  </li>))}
              </ul>
            </div>

            {/* Featured products fan */}
            <div className="flex items-center justify-center px-2 pb-3" dir="ltr">
              {(ready ? featured.slice(0, 3) : []).map((p, i) => (<Link key={p.id} to="/product/$id" params={{ id: p.id }} aria-label={t(p.name ?? "")} className={`block w-[36%] max-w-52 aspect-square rounded-2xl overflow-hidden border border-border-strong bg-surface-2 shadow-2xl transition-transform duration-200 hover:-translate-y-1 ${i === 1 ? "relative z-10 scale-115 -mx-[5%]" : i === 0 ? "-rotate-6 translate-y-3" : "rotate-6 translate-y-3"}`}>
                  <img src={p.image} alt="" fetchPriority={i === 1 ? "high" : "auto"} decoding="async" className="w-full h-full object-cover"/>
                </Link>))}
              {!ready && Array.from({ length: 3 }).map((_, i) => (<div key={i} className={`w-[36%] max-w-52 aspect-square rounded-2xl skeleton ${i === 1 ? "relative z-10 scale-115 -mx-[5%]" : i === 0 ? "-rotate-6 translate-y-3" : "rotate-6 translate-y-3"}`}/>))}
            </div>
          </div>
        </Container>
      </section>

      {/* Categories */}
      <section className="py-10 md:py-14">
        <Container>
          {catalogError && (<div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm">
              <span>{t(catalogError ?? "")}</span>
              <button type="button" onClick={() => refreshCatalog()} className="font-semibold text-primary hover:underline">{t(" \u0625\u0639\u0627\u062F\u0629 \u0627\u0644\u0645\u062D\u0627\u0648\u0644\u0629 ")}</button>
            </div>)}
          <SectionHeader title={t("أقسام المتجر")} subtitle={t("اختر ما يناسبك من فئات متنوعة")} allTo="/categories"/>
          {!ready ? (<SkeletonCards />) : (<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {categories.map((c) => (<CategoryCard key={c.slug} category={c}/>))}
            </div>)}
        </Container>
      </section>

      {/* Promo banner */}
      {settings["promo_enabled"] !== "false" && (settings["promo_title"] || settings["promo_subtitle"]) && (<section className="pb-4">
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

      {/* Bestsellers */}
      <section className="py-8 md:py-10">
        <Container>
          <SectionHeader title={t("الأكثر مبيعاً")} subtitle={t("المنتجات المفضلة لدى عملائنا")}/>
          {!ready ? (<SkeletonGrid count={8}/>) : (<div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {bestsellers.map((p) => (<ProductCard key={p.id} product={p}/>))}
            </div>)}
        </Container>
      </section>

      {/* New arrivals */}
      <section className="py-8 md:py-10">
        <Container>
          <SectionHeader title={t("وصل حديثاً")} subtitle={t("أحدث المنتجات في المتجر")}/>
          {!ready ? (<SkeletonGrid count={8}/>) : (<div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
              {newArrivals.map((p) => (<ProductCard key={p.id} product={p}/>))}
            </div>)}
        </Container>
      </section>


      {/* Reviews */}
      <section className="py-12 mt-6 border-t border-border">
        <Container>
          <SectionHeader title={t("آراء عملائنا")} subtitle={t("ثقتك شرفنا")}/>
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
function SectionHeader({ title, subtitle, allTo }: {
    title: string;
    subtitle?: string;
    allTo?: "/categories";
}) {
    useLanguage();
    return (<div className="mb-5 flex items-end justify-between gap-4">
      <div className="min-w-0 border-s-4 border-primary ps-3">
        <h2 className="text-xl md:text-3xl">{t(title ?? "")}</h2>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{t(subtitle ?? "")}</p>}
      </div>
      {allTo && (<Link to={allTo} className="shrink-0 text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors duration-150">
          {t("عرض الكل")}<ArrowLeft className="w-3.5 h-3.5 ltr:rotate-180"/>
        </Link>)}
    </div>);
}
