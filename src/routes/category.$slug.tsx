import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { ProductFilters, EmptyProducts } from "@/components/ProductFilters";
import { listingSearch, filterProducts, durationOptions, type ListingSearch } from "@/lib/product-listing";
import { ProductCard } from "@/components/ProductCard";
import { SkeletonGrid, productGrid } from "@/components/Skeleton";
import { useCatalog } from "@/lib/catalog";
import { listableProducts } from "@/lib/data";
import { useMemo } from "react";
export const Route = createFileRoute("/category/$slug")({
    validateSearch: listingSearch,
    component: CategoryPage,
    errorComponent: () => (<Layout><Container className="py-20 text-center">{t("\u062D\u062F\u062B \u062E\u0637\u0623")}</Container></Layout>),
    head: ({ params }) => ({
        meta: [
            { title: `قسم ${params.slug} — FPI STOR` },
            { name: "description", content: `تصفح منتجات قسم ${params.slug} في متجر FPI STOR بالدينار العراقي مع تسليم فوري.` },
            { property: "og:title", content: `قسم ${params.slug} — FPI STOR` },
            { property: "og:description", content: `منتجات قسم ${params.slug} بالدينار العراقي.` },
            { property: "og:url", content: `https://fpistor.com/category/${params.slug}` },
        {property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}],
        links: [{ rel: "canonical", href: `https://fpistor.com/category/${params.slug}` }],
    }),
});
function CategoryPage() {
    const language = useLanguage((s) => s.language);
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const updateFilters = (patch: ListingSearch) => { void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }); };
    const resetFilters = () => { void navigate({ to: ".", search: {}, replace: true, resetScroll: false }); };
    const { slug } = Route.useParams();
    const categories = useCatalog((s) => s.categories);
    const products = useCatalog((s) => s.products);
    const ready = useCatalog((s) => s.ready);
    const cat = useMemo(() => categories.find((c) => c.slug === slug), [categories, slug]);
    const categoryProducts = useMemo(() => products.filter((p) => p.categorySlug === slug), [products, slug]);
    const items = useMemo(() => filterProducts(categoryProducts, categories, { ...search, cat: slug }), [categoryProducts, categories, search, slug, language]);
    const durations = useMemo(() => durationOptions(categoryProducts), [categoryProducts]);
    if (!cat) {
        return (<Layout>
        <Container className="py-20 text-center">
          <h1 className="text-2xl font-black">{t("\u0627\u0644\u0642\u0633\u0645 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F")}</h1>
        </Container>
      </Layout>);
    }
    return (<Layout>
      <Container className="py-10">
        <div className="mb-8 flex items-center gap-4">
          {cat.image_url ? (<img loading="lazy" decoding="async" src={cat.image_url} alt={t(cat.name ?? "")} className="w-16 h-16 rounded-xl object-cover"/>) : (<div className="text-5xl">{cat.icon}</div>)}
          <div>
            <h1 className="text-3xl font-black">{t(cat.name ?? "")}</h1>
            <div className="text-sm text-muted-foreground">{items.length}{t(" \u0645\u0646\u062A\u062C")}</div>
          </div>
        </div>
        <ProductFilters search={search} durations={durations} onChange={updateFilters} onReset={resetFilters}/>
        {!ready ? (<SkeletonGrid count={8}/>) : items.length === 0 ? (<EmptyProducts/>) : (<div className={productGrid}>
            {items.map((p) => (<ProductCard key={p.id} product={p}/>))}
          </div>)}
      </Container>
    </Layout>);
}
