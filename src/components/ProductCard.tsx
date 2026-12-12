import { t, useLanguage } from "@/lib/i18n";
import { Link } from "@tanstack/react-router";
import { Plus, Check, ChevronLeft } from "lucide-react";
import { memo } from "react";
import { useCart } from "@/lib/cart";
import { useCatalog } from "@/lib/catalog";
import { baseProductName, formatIQD, type Product } from "@/lib/data";
import { toast } from "sonner";

// Compact storefront card: logo tile, availability mark, name, plan, price and one action.
function ProductCardBase({ product }: { product: Product }) {
    useLanguage();
    const add = useCart((s) => s.add);
    const inCart = useCart((s) => s.items.some((i) => i.product.id === product.id));
    const categoryName = useCatalog((s) => s.categories.find((c) => c.slug === product.categorySlug)?.name);
    const name = baseProductName(product);
    const soldOut = !product.inStock || product.stock === 0;
    const lowStock = !soldOut && typeof product.stock === "number" && product.stock <= 5;
    const plan = product.variantGroup ? t("عرض الخيارات") : categoryName ? t(categoryName) : "";
    const addToCart = () => {
        if (soldOut) return;
        if (add(product)) toast.success(t("تمت الإضافة إلى السلة"));
        else toast.error(t("لا يمكن إضافة أكثر من الكمية المتوفرة"));
    };
    return (<article className="card-neon rounded-2xl p-4 flex flex-col">
      <Link to="/product/$id" params={{ id: product.id }} className="block rounded-lg">
        <div className="flex items-start justify-between gap-3">
          <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-2 text-base font-bold">
            {product.image ? (<img src={product.image} alt="" loading="lazy" decoding="async" width={56} height={56} className="h-full w-full object-cover"/>) : name.charAt(0)}
          </span>
          <span className={`mt-1 inline-flex items-center gap-1.5 text-xs ${soldOut ? "text-muted-foreground" : lowStock ? "text-primary" : "text-accent"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${soldOut ? "bg-muted-foreground" : lowStock ? "bg-primary" : "bg-accent"}`}/>
            {soldOut ? t("غير متوفر") : lowStock ? <span className="price">{t("متوفر: ")}{product.stock}</span> : t("تسليم فوري")}
          </span>
        </div>
        <h3 className="mt-4 text-[15px] font-medium leading-snug line-clamp-2">{t(name)}</h3>
        <p className="mt-1 min-h-5 truncate text-sm text-muted-foreground">{plan}</p>
      </Link>

      <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-2 pt-5">
        <div className="price min-w-0">
          {product.variantGroup && <div className="text-[11px] text-muted-foreground">{t("يبدأ من")}</div>}
          <div className="text-lg font-semibold leading-tight">{formatIQD(product.price)}</div>
          {product.oldPrice ? (<div className="text-xs text-muted-foreground line-through">{formatIQD(product.oldPrice)}</div>) : null}
        </div>
        {product.variantGroup ? (<Link to="/product/$id" params={{ id: product.id }} className={`${action} bg-primary text-primary-foreground hover:brightness-110`}>
            {t("الخيارات")}<ChevronLeft className="h-4 w-4 ltr:rotate-180"/>
          </Link>) : (<button type="button" onClick={addToCart} disabled={soldOut} aria-label={`${t("أضف للسلة")}: ${t(name)}`} className={`${action} ${soldOut ? "cursor-not-allowed bg-foreground/5 text-muted-foreground" : inCart ? "bg-foreground/10 text-foreground" : "bg-primary text-primary-foreground hover:brightness-110"}`}>
            {inCart ? <Check className="h-4 w-4"/> : <Plus className="h-4 w-4"/>}
            {inCart ? t("في السلة") : t("أضف")}
          </button>)}
      </div>
    </article>);
}
const action = "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl px-4 text-sm font-medium transition duration-150";
export const ProductCard = memo(ProductCardBase);
