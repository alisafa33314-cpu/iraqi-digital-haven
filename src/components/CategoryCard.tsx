import { Link } from "@tanstack/react-router";
import { t, useLanguage } from "@/lib/i18n";

type CardCategory = { slug: string; name: string; icon?: string | null; image_url?: string | null; count: number };
const tile = "card-neon group relative flex aspect-square w-full flex-col justify-between overflow-hidden rounded-3xl p-4 text-start";

function Body({ c }: { c: CardCategory }) {
    return (<>
      {c.image_url ? (<>
          <img src={c.image_url} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover"/>
          <span aria-hidden className="absolute inset-0 bg-linear-to-t from-background via-background/45 to-background/70"/>
        </>) : (<span aria-hidden className="pointer-events-none absolute -bottom-4 -start-2 text-[96px] leading-none opacity-15">{c.icon}</span>)}
      <span className="relative line-clamp-2 text-lg font-semibold leading-snug">{t(c.name ?? "")}</span>
      <span className="relative flex flex-wrap items-center justify-between gap-1.5">
        <span className="price text-[13px] text-muted-foreground">{c.count}{t(" \u0645\u0646\u062A\u062C")}</span>
        <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-medium text-neon">{t("اطلب الآن")}</span>
      </span>
    </>);
}

// Square tile everywhere. With onSelect it filters the page it sits on; otherwise it opens the category page.
export function CategoryCard({ category: c, onSelect }: { category: CardCategory; onSelect?: (slug: string) => void }) {
    useLanguage();
    if (onSelect) return (<button type="button" onClick={() => onSelect(c.slug)} className={tile}><Body c={c}/></button>);
    return (<Link to="/category/$slug" params={{ slug: c.slug }} className={tile}><Body c={c}/></Link>);
}
