import { t, useLanguage, locale, pageMeta } from "@/lib/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { Layout, Container } from "@/components/Layout";
import { ProductFilters, EmptyProducts } from "@/components/ProductFilters";
import { listingSearch, filterProducts, durationOptions, type ListingSearch } from "@/lib/product-listing";
import { ProductCard } from "@/components/ProductCard";
import { SkeletonGrid, productGrid } from "@/components/Skeleton";
import { useCatalog } from "@/lib/catalog";
import { listableProducts } from "@/lib/data";
import { Search as SearchIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
export const Route = createFileRoute("/search")({
    head: () => ({
        meta: [
            { title: "بحث — FPI STOR" },
            { name: "description", content: "ابحث عن اشتراكات، ألعاب، حسابات وكفت كارد في متجر FPI STOR." },
            { name: "robots", content: "noindex, follow" },
            { property: "og:url", content: "https://fpistor.com/search" },
        {property:"og:title", content:"بحث — FPI STOR"},{property:"og:description", content:"ابحث عن اشتراكات، ألعاب، حسابات وكفت كارد في متجر FPI STOR."},{property:"og:type",content:"website"},{name:"twitter:card",content:"summary_large_image"}],
        links: [{ rel: "canonical", href: "https://fpistor.com/search" }],
    }),
    validateSearch: listingSearch,
    component: SearchPage,
});
function SearchPage() {
    const language = useLanguage((s) => s.language);
    const search = Route.useSearch();
    const navigate = Route.useNavigate();
    const updateFilters = (patch: ListingSearch) => { void navigate({ to: ".", search: (prev) => ({ ...prev, ...patch }), replace: true, resetScroll: false }); };
    const resetFilters = () => { void navigate({ to: ".", search: {}, replace: true, resetScroll: false }); };
    const products = useCatalog((s) => s.products);
    const categories = useCatalog((s) => s.categories);
    const ready = useCatalog((s) => s.ready);
    const results = useMemo(() => filterProducts(products, categories, search), [products, categories, search, language]);
    const durations = useMemo(() => durationOptions(products), [products]);
    return (<Layout filter={{ active: search.cat ?? "all", onChange: (cat) => updateFilters({ cat: cat === "all" ? undefined : cat }) }}>
      <Container className="py-10">
        <h1 className="text-3xl font-black mb-5">{t("\u0627\u0644\u0628\u062D\u062B \u0641\u064A \u0627\u0644\u0645\u062A\u062C\u0631")}</h1>
        <ProductFilters search={search} durations={durations} onChange={updateFilters} onReset={resetFilters}/>
        <div className="text-sm text-muted-foreground mb-4">{results.length}{t(" \u0646\u062A\u064A\u062C\u0629")}</div>
        {!ready ? (<SkeletonGrid count={8}/>) : results.length === 0 ? <EmptyProducts/> : (<div className={productGrid} data-testid="search-results">
            {results.map((p) => (<ProductCard key={p.id} product={p}/>))}
          </div>)}
      </Container>
    </Layout>);
}
