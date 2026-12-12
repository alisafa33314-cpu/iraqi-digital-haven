import { t, useLanguage } from "@/lib/i18n";
import { Link, useNavigate } from "@tanstack/react-router";
import { ShoppingCart, Zap, Check } from "lucide-react";
import { memo } from "react";
import { useCart } from "@/lib/cart";
import { baseProductName, formatIQD, type Product } from "@/lib/data";
import { toast } from "sonner";

function ProductCardBase({ product }: { product: Product }) {
    useLanguage();
    const add = useCart((s) => s.add);
    const clear = useCart((s) => s.clear);
    const navigate = useNavigate();
    const discount = product.oldPrice ? Math.round(100 - (product.price / product.oldPrice) * 100) : 0;
    const soldOut = !product.inStock || product.stock === 0;
    const lowStock = !soldOut && typeof product.stock === "number" && product.stock <= 5;
    const addToCart = () => {
        if (soldOut) return;
        if (add(product)) toast.success(t("تمت الإضافة إلى السلة"));
        else toast.error(t("لا يمكن إضافة أكثر من الكمية المتوفرة"));
    };
    const orderNow = () => {
        if (soldOut) return;
        clear();
        if (add(product)) navigate({ to: "/checkout" });
        else toast.error(t("لا يمكن إضافة أكثر من الكمية المتوفرة"));
    };
    return (<div className="card-neon rounded-xl overflow-hidden flex flex-col">
      <Link to="/product/$id" params={{ id: product.id }} className="relative aspect-square overflow-hidden bg-surface-2 block">
        <img src={product.image} alt={t(product.name ?? "")} loading="lazy" decoding="async" className="w-full h-full object-contain"/>
        {discount > 0 && (<span className="price absolute top-2 start-2 px-1.5 py-0.5 rounded-md bg-primary text-primary-foreground text-[11px] font-semibold" dir="ltr">-{discount}%</span>)}
        {soldOut && (<div className="absolute inset-0 bg-background/75 flex items-center justify-center">
            <span className="px-3 py-1 rounded-md bg-surface border border-border-strong font-medium text-xs">{t("غير متوفر")}</span>
          </div>)}
      </Link>
      <div className="p-3 sm:p-4 flex-1 flex flex-col gap-2">
        <Link to="/product/$id" params={{ id: product.id }} className="font-medium text-sm leading-snug line-clamp-2 min-h-[2.5rem] hover:text-primary transition-colors duration-150">
          {t(baseProductName(product))}
        </Link>
        {!soldOut && (<div className={`inline-flex w-fit items-center gap-1 text-[11px] ${lowStock ? "text-primary font-medium" : "text-muted-foreground"}`}>
            {lowStock ? <span className="price">{t("متوفر: ")}{product.stock}</span> : <><Check className="w-3 h-3 text-accent"/>{t("تسليم فوري")}</>}
          </div>)}
        <div className="mt-auto">
          {product.variantGroup && <div className="text-[11px] text-muted-foreground">{t("يبدأ من")}</div>}
          <div className="price flex items-baseline gap-2 flex-wrap">
            <span className="font-bold text-base sm:text-lg">{formatIQD(product.price)}</span>
            {product.oldPrice && (<span className="text-xs text-muted-foreground line-through">{formatIQD(product.oldPrice)}</span>)}
          </div>
        </div>
        {product.variantGroup ? (<Link to="/product/$id" params={{ id: product.id }} className={quietBtn}>
            {t("عرض الخيارات")}</Link>) : (<div className="flex gap-2">
            <button onClick={orderNow} disabled={soldOut} className={`flex-1 min-w-0 ${quietBtn}`}>
              <Zap className="w-3.5 h-3.5 text-primary shrink-0"/><span className="truncate">{t("اطلب الآن")}</span></button>
            <button onClick={addToCart} disabled={soldOut} aria-label={t("أضف للسلة")} className="w-10 h-10 shrink-0 rounded-lg border border-border-strong flex items-center justify-center disabled:opacity-40 hover:bg-surface-2 transition-colors duration-150">
              <ShoppingCart className="w-4 h-4"/></button>
          </div>)}
      </div>
    </div>);
}
const quietBtn = "h-10 rounded-lg bg-surface-2 border border-border-strong text-sm font-semibold flex items-center justify-center gap-1.5 disabled:opacity-40 hover:bg-primary hover:border-primary hover:text-primary-foreground transition-colors duration-150";
export const ProductCard = memo(ProductCardBase);
