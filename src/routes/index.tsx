import { t, useLanguage } from "@/lib/i18n";
import { useState, useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { ProductCard } from "@/components/ProductCard";
import { CategoryCard } from "@/components/CategoryCard";
import { SkeletonGrid, SkeletonCards, productGrid } from "@/components/Skeleton";
import { reviews as staticReviews, listableProducts } from "@/lib/data";
import { useCatalog } from "@/lib/catalog";
import { Star, ShieldCheck, BadgeCheck, Zap } from "lucide-react";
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
    validateSearch: (s: Record<string, unknown>): { cat?: string } => (typeof s["cat"] === "string" && s["cat"] ? { cat: s["cat"] } : {}),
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
    const category = search.cat && categories.some((c) => c.slug === search.cat) ? search.cat : "all";
    const list = useMemo(() => listableProducts(products).filter((p) => category === "all" || p.categorySlug === category), [products, category]);
    const title = category === "all" ? "كل المنتجات" : categories.find((c) => c.slug === category)?.name ?? "";
    // Category filter lives in the URL; choosing one scrolls to the product list.
    const jump = (slug: string) => {
        void navigate({ to: ".", search: slug === "all" ? {} : { cat: slug }, replace: true, resetScroll: false });
        document.getElementById("products")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    const allReviews = useMemo(() => [
        ...dbReviews.map((r) => ({ name: r.customer_name, text: r.comment || "", rating: r.rating, product: r.product_name })),
        ...(dbReviews.length === 0 ? staticReviews.map((r) => ({ ...r, product: null as string | null })) : []),
    ].slice(0, 8), [dbReviews]);
    const displayedReviews = useMemo(() => (showAllReviews ? allReviews : allReviews.slice(0, 3)), [allReviews, showAllReviews]);
    return (<Layout filter={{ active: category, onChange: jump }}>
      {/* Hero */}
      <section>
        <Container className="sm:px-6 pb-10 pt-14 sm:pb-14 sm:pt-24">
          <h1 className="max-w-2xl text-[34px] leading-[1.25] tracking-tight sm:text-5xl sm:leading-[1.2]">{t("اشتراكاتك الرقمية، تصلك خلال دقائق.")}</h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground">{t("منصات بث وألعاب وحسابات بأسعار واضحة بالدينار العراقي.")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => jump("all")} className="h-12 rounded-xl bg-primary px-7 text-[15px] font-semibold text-primary-foreground transition duration-150 hover:brightness-110">{t("تصفح المتجر")}</button>
            <Link to="/how-to-buy" className="inline-flex h-12 items-center rounded-xl border border-border px-6 text-[15px] text-muted-foreground transition-colors duration-150 hover:bg-foreground/5 hover:text-foreground">{t("دليل الشراء")}</Link>
          </div>
        </Container>
      </section>

      {/* Value strip */}
      <div className="border-y border-border">
        <Container className="sm:px-6">
          <ul className="flex items-center justify-between gap-4 overflow-x-auto no-scrollbar py-4 text-sm sm:justify-start sm:gap-12">
            {[
            { icon: Zap, label: t("تسليم فوري") },
            { icon: ShieldCheck, label: t("دفع آمن") },
            { icon: BadgeCheck, label: t("خدمة موثوقة") },
        ].map(({ icon: Icon, label }) => (<li key={label} className="flex shrink-0 items-center gap-2 text-muted-foreground">
                <Icon className="h-4 w-4 text-primary" strokeWidth={1.75}/>{label}
              </li>))}
          </ul>
        </Container>
      </div>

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

      {/* Products */}
      <section id="products" className="scroll-mt-20 py-12 sm:py-16">
        <Container className="sm:px-6">
          <SectionHeader title={t(title)} hint={ready ? `${list.length}${t(" \u0645\u0646\u062A\u062C")}` : undefined}/>
          {!ready ? (<SkeletonGrid count={8}/>) : list.length === 0 ? (<p className="rounded-2xl border border-border bg-surface p-10 text-center text-muted-foreground">{t("لا توجد منتجات مطابقة. جرّب قسماً آخر.")}</p>) : (<div className={productGrid}>
              {list.map((p) => (<ProductCard key={p.id} product={p}/>))}
            </div>)}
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
const categoryGrid = "grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4";
function SectionHeader({ title, hint }: {
    title: string;
    hint?: string | undefined;
}) {
    return (<div className="mb-5 flex items-end justify-between gap-4">
      <h2 className="min-w-0 truncate text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>
      {hint && <span className="price shrink-0 text-sm text-muted-foreground">{hint}</span>}
    </div>);
}
