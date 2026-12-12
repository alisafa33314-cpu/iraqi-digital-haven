import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import { CategoryCard } from "@/components/CategoryCard";
import { SkeletonGrid, SkeletonCards } from "@/components/Skeleton";
import { reviews as staticReviews, listableProducts } from "@/lib/data";
import { useCatalog } from "@/lib/catalog";
import { ArrowLeft, Star, Shield, Clock } from "lucide-react";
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
      <section>
        <Container className="pt-12 pb-10 md:pt-20 md:pb-16">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-muted-foreground mb-4 flex items-center gap-2">
              <span className="w-6 h-px bg-primary"/>{t("متجر رقمي عراقي")}</div>
            <h1 className="text-4xl md:text-6xl font-bold leading-[1.2] mb-4">{t(" \u0645\u062A\u062C\u0631\u0643 \u0627\u0644\u0631\u0642\u0645\u064A ")}<span className="text-primary">{t("\u0641\u064A \u0627\u0644\u0639\u0631\u0627\u0642")}</span>
            </h1>
            <p className="text-muted-foreground text-base md:text-lg mb-7">{t("اشتراكات وألعاب وبطاقات رقمية بالدينار العراقي.")}</p>
            <div className="flex flex-wrap gap-3">
              <Link to="/categories" className="h-12 px-6 rounded-lg bg-primary text-primary-foreground font-semibold btn-glow inline-flex items-center gap-2">{t(" \u062A\u0635\u0641\u062D \u0627\u0644\u0645\u062A\u062C\u0631 ")}<ArrowLeft className="w-4 h-4 ltr:rotate-180"/>
              </Link>
              <Link to="/how-to-buy" className="h-12 px-6 rounded-lg border border-border-strong font-semibold inline-flex items-center hover:bg-surface-2 transition-colors duration-150">{t(" \u062F\u0644\u064A\u0644 \u0627\u0644\u0634\u0631\u0627\u0621 ")}</Link>
            </div>
          </div>
        </Container>

        {/* Trust strip */}
        <div className="border-y border-border">
          <Container>
            <ul className="grid grid-cols-3">
              {[
            { icon: Clock, label: t("تسليم فوري") },
            { icon: Shield, label: t("دفع آمن") },
            { icon: Star, label: t("خدمة موثوقة") },
        ].map(({ icon: Icon, label }) => (<li key={label} className="h-12 flex items-center justify-center gap-2 text-xs sm:text-sm text-muted-foreground border-s border-border first:border-s-0">
                  <Icon className="w-4 h-4 text-primary shrink-0"/>
                  <span className="truncate">{label}</span>
                </li>))}
            </ul>
          </Container>
        </div>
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
            <div className="rounded-xl border border-border bg-surface p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="min-w-0">
                {settings["promo_subtitle"] && (<div className="text-primary text-xs font-semibold mb-2">{t(settings["promo_subtitle"])}</div>)}
                <div className="text-2xl md:text-3xl font-bold leading-snug">
                  {t(settings["promo_title"] || "")}
                </div>
              </div>
              {settings["promo_cta_slug"] && (<Link to="/category/$slug" params={{ slug: settings["promo_cta_slug"] }} className="h-11 px-6 rounded-lg bg-primary text-primary-foreground font-semibold btn-glow shrink-0 inline-flex items-center justify-center">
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
      <div className="min-w-0">
        <h2 className="text-xl md:text-2xl font-bold">{t(title ?? "")}</h2>
        {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{t(subtitle ?? "")}</p>}
      </div>
      {allTo && (<Link to={allTo} className="shrink-0 text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors duration-150">
          {t("عرض الكل")}<ArrowLeft className="w-3.5 h-3.5 ltr:rotate-180"/>
        </Link>)}
    </div>);
}
