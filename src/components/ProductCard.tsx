import { t, useLanguage, locale } from "@/lib/i18n";
import { Link, useNavigate } from "@tanstack/react-router";
import { Plus, Minus, Heart, Flame, ChevronLeft, Bell } from "lucide-react";
import { memo } from "react";
import { useCart } from "@/lib/cart";
import { useCatalog } from "@/lib/catalog";
import { useFavorites } from "@/lib/favorites";
import { baseProductName, discountPercent, hasProductImage, isAvailable, type Product } from "@/lib/data";
import { productSlug } from "@/lib/product-urls";
import { toast } from "sonner";

const num = (n: number) => new Intl.NumberFormat(locale()).format(Math.round(n));
// Stable hue per product name for the cover shown when a product has no image.
const hueOf = (s: string) => Array.from(s).reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);

// Storefront card: cover image, favourite, discount, name, category, price, add/stepper and real sales count.
function ProductCardBase({ product, badge }: { product: Product; badge?: string | undefined }) {
    const language = useLanguage((s) => s.language);
    const navigate = useNavigate();
    const add = useCart((s) => s.add);
    const setQty = useCart((s) => s.setQty);
    const remove = useCart((s) => s.remove);
    const qty = useCart((s) => s.items.find((i) => i.product.id === product.id)?.qty ?? 0);
    const fav = useFavorites((s) => s.ids.includes(product.id));
    const toggleFav = useFavorites((s) => s.toggle);
    const categoryName = useCatalog((s) => s.categories.find((c) => c.slug === product.categorySlug)?.name);
    const name = baseProductName(product);
    const soldOut = !isAvailable(product);
    const off = discountPercent(product);
    const hue = hueOf(name);
    const plus = () => {
        if (soldOut) return;
        if (add(product)) { if (qty === 0) toast.success(t("تمت الإضافة إلى السلة")); }
        else toast.error(t("لا يمكن إضافة أكثر من الكمية المتوفرة"));
    };
    const minus = () => (qty <= 1 ? remove(product.id) : setQty(product.id, qty - 1));
    const buyNow = () => {
        if (soldOut) return;
        if (!add(product)) {
            toast.error(t("لا يمكن إضافة أكثر من الكمية المتوفرة"));
            return;
        }
        void navigate({ to: "/cart" });
    };
    return (<article className="card-neon flex h-full flex-col overflow-hidden rounded-3xl">
      <div className="relative">
        <Link to="/product/$id" params={{ id: productSlug(product) }} aria-label={t(name)} className="block">
          {hasProductImage(product) ? (<img src={product.image} alt="" loading="lazy" decoding="async" className="aspect-[1/1.05] w-full object-cover"/>) : (<div className="grid aspect-[1/1.05] w-full place-items-center" style={{ background: `hsl(${hue} 65% 50% / 0.12)` }}>
              <span aria-hidden className="text-7xl font-bold" style={{ color: `hsl(${hue} 70% 62%)` }}>{name.charAt(0)}</span>
            </div>)}
        </Link>
        <button type="button" onClick={() => toggleFav(product.id)} aria-label={t("المفضلة")} aria-pressed={fav} className="absolute start-2.5 top-2.5 grid h-9 w-9 place-items-center rounded-full bg-background/60 backdrop-blur-sm">
          <Heart className={`h-[17px] w-[17px] ${fav ? "fill-primary text-primary" : "text-foreground"}`}/>
        </button>
        {off ? (<span className="price absolute end-2.5 top-2.5 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">{t("خصم")} <span dir="ltr">{num(off)}%</span></span>) : badge ? (<span className="absolute bottom-2.5 end-2.5 flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-semibold text-primary-foreground"><Flame className="h-3.5 w-3.5"/>{badge}</span>) : null}
      </div>
      <div className="flex flex-1 flex-col px-3.5 pb-3.5 pt-3 sm:px-4 sm:pb-4">
        <Link to="/product/$id" params={{ id: productSlug(product) }} className="block">
          <h3 className="line-clamp-2 min-h-[2.8em] text-[15px] font-semibold leading-snug">{t(name)}</h3>
        </Link>
        {categoryName && (<span className="mt-2 w-fit max-w-full truncate rounded-full border border-border px-2.5 py-0.5 text-xs text-muted-foreground">{t(categoryName)}</span>)}
        <div className="mt-auto pt-4">
          <div className="price leading-tight">
            {product.variantGroup && <div className="text-[11px] text-muted-foreground">{t("يبدأ من")}</div>}
            <span className="inline-flex items-baseline gap-1">
              <span dir="ltr" className="gold-text text-[22px] font-extrabold">{num(product.price)}</span>
              <span className="text-xs text-muted-foreground">{language === "en" ? "IQD" : "د.ع"}</span>
            </span>
            {off ? (<div className="text-xs text-muted-foreground"><span dir="ltr" className="line-through">{num(product.oldPrice ?? 0)}</span></div>) : null}
          </div>
          <div className="mt-3 space-y-2">
            {soldOut ? (<Link to="/product/$id" params={{ id: productSlug(product) }} aria-label={`${t("أعلمني عند التوفر")}: ${t(name)}`} className={`${action} btn-glow bg-primary text-primary-foreground hover:brightness-110`}><Bell className="h-4 w-4"/>{t("أعلمني عند التوفر")}</Link>) : (<button type="button" onClick={buyNow} aria-label={`${t("شراء الآن")}: ${t(name)}`} className={`${action} btn-glow bg-primary text-primary-foreground hover:brightness-110`}>
              {t("شراء الآن")}<ChevronLeft className="h-4 w-4 ltr:rotate-180"/>
            </button>)}
            {product.variantGroup ? (<Link to="/product/$id" params={{ id: productSlug(product) }} className={`${action} border border-primary/30 bg-surface-2 text-foreground hover:border-primary`}>
                {t("الخيارات")}<ChevronLeft className="h-4 w-4 ltr:rotate-180"/>
              </Link>) : qty > 0 ? (<div className="flex h-10 items-center justify-between rounded-full border border-primary/30 bg-surface-2">
                <button type="button" aria-label={`${t("إنقاص")}: ${t(name)}`} onClick={minus} className={stepBtn}><Minus className="h-3.5 w-3.5"/></button>
                <span className="price text-sm font-semibold" data-testid="card-qty">{num(qty)}</span>
                <button type="button" aria-label={`${t("زيادة")}: ${t(name)}`} onClick={plus} className={stepBtn}><Plus className="h-3.5 w-3.5"/></button>
              </div>) : (<button type="button" onClick={plus} disabled={soldOut} aria-label={`${t("أضف للسلة")}: ${t(name)}`} className={`${action} ${soldOut ? "cursor-not-allowed bg-foreground/5 text-muted-foreground" : "border border-primary/30 bg-surface-2 text-foreground hover:border-primary"}`}>
                {soldOut ? t("نفدت") : t("أضف")}
              </button>)}
          </div>
          {product.sold ? (<p className="price mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"><Flame className="h-3.5 w-3.5 text-primary"/>{t("مباع")} {num(product.sold)}</p>) : null}
        </div>
      </div>
    </article>);
}
const action = "inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-full px-5 text-sm font-semibold transition duration-150";
const stepBtn = "grid h-10 w-10 place-items-center rounded-full text-muted-foreground transition-colors duration-150 hover:text-foreground";
export const ProductCard = memo(ProductCardBase);
