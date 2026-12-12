import { Link } from "@tanstack/react-router";
import { t, useLanguage } from "@/lib/i18n";

type CardCategory = { slug: string; name: string; icon?: string | null; image_url?: string | null; count: number };
const tile = "card-neon group flex w-full flex-col items-start gap-6 rounded-2xl p-4 text-start sm:p-5";

function Body({ c }: { c: CardCategory }) {
    return (<>
      <span className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-surface-2 text-xl">
        {c.image_url ? (<img src={c.image_url} alt="" loading="lazy" decoding="async" width={40} height={40} className="h-full w-full object-cover"/>) : c.icon}
      </span>
      <span className="w-full min-w-0">
        <span className="block truncate text-[15px] font-medium">{t(c.name ?? "")}</span>
        <span className="price mt-0.5 block text-sm text-muted-foreground">{c.count}{t(" \u0645\u0646\u062A\u062C")}</span>
      </span>
    </>);
}

// One tile size everywhere. With onSelect it filters the page it sits on; otherwise it opens the category page.
export function CategoryCard({ category: c, onSelect }: { category: CardCategory; onSelect?: (slug: string) => void }) {
    useLanguage();
    if (onSelect) return (<button type="button" onClick={() => onSelect(c.slug)} className={tile}><Body c={c}/></button>);
    return (<Link to="/category/$slug" params={{ slug: c.slug }} className={tile}><Body c={c}/></Link>);
}
