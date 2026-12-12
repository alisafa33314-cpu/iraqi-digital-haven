import { Link } from "@tanstack/react-router";
import { t, useLanguage } from "@/lib/i18n";

// One tile size everywhere: fixed logo box, single-line name, product count.
export function CategoryCard({ category: c }: {
    category: { slug: string; name: string; icon?: string | null; image_url?: string | null; count: number };
}) {
    useLanguage();
    return (<Link to="/category/$slug" params={{ slug: c.slug }} className="card-neon rounded-xl p-4 flex flex-col items-center text-center gap-3 hover:bg-surface-2">
      <div className="w-14 h-14 rounded-xl bg-surface-2 overflow-hidden flex items-center justify-center text-3xl">
        {c.image_url ? (<img src={c.image_url} alt="" loading="lazy" decoding="async" width={56} height={56} className="w-full h-full object-cover"/>) : c.icon}
      </div>
      <div className="w-full min-w-0">
        <div className="font-semibold text-sm truncate">{t(c.name ?? "")}</div>
        <div className="price text-xs text-muted-foreground mt-0.5">{c.count}{t(" \u0645\u0646\u062A\u062C")}</div>
      </div>
    </Link>);
}
