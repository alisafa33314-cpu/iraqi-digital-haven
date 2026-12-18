import { locale, useLanguage } from "./i18n";
// Shared types + helpers. Products/categories/payment methods now live in the
// database and are exposed via `useCatalog` (see ./catalog.ts).

export type Category = {
  slug: string;
  name: string;
  icon: string;
  image_url?: string | null;
  count: number;
};

export type Product = {
  id: string;
  name: string;
  categorySlug: string;
  price: number; // IQD
  image: string;
  description: string;
  inStock: boolean;
  stock?: number;
  activationInstructions?: string | null;
  activationImages?: string[];
  isFeatured?: boolean;
  displayOrder?: number;
  variantGroup?: string | null;
  variantLabel?: string | null;
  variantSort?: number;
  variantPrimary?: boolean;
  /** Units sold in completed orders (whole duration group for a listed variant). */
  sold?: number;
  // Optional legacy fields, kept for cart-persisted items
  oldPrice?: number;
  bestseller?: boolean;
  isNew?: boolean;
  rating?: number;
  reviews?: number;
};

export type PaymentMethod = {
  id: string;
  name: string;
  number: string;
  note?: string | null;
  image_url?: string | null;
  barcode_url?: string | null;
  tax?: number;
};

export const reviews = [
  { name: "أحمد الموسوي", text: "تسليم أسرع من الخيال! خلال دقيقتين وصلني الكود.", rating: 5 },
  { name: "علي حسن", text: "أسعار ممتازة والدعم متعاون جداً. أنصح فيهم بقوة.", rating: 5 },
  { name: "فاطمة كريم", text: "أول مرة أطلب من متجر عراقي ويطلع بهاي الاحترافية.", rating: 5 },
  { name: "مصطفى الجبوري", text: "طلبت اشتراك نتفلكس وشغال 100%. شكراً FPI.", rating: 4 },
];

export const formatIQD = (n: number) =>
  new Intl.NumberFormat(locale()).format(Math.round(n)) + (useLanguage.getState().language === "en" ? " IQD" : " د.ع");

// Catalog fills a stand-in URL when a product has no image; cards show a coloured cover instead.
export const hasProductImage = (p: Product) => !!p.image && !p.image.includes("placehold.co");

// Whole-number discount from the old price, or 0 when there is none.
export const discountPercent = (p: Pick<Product, "price" | "oldPrice">) =>
  p.oldPrice && p.oldPrice > p.price ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;

// Sales shown on a listed card: a duration group counts all its variants together.
export const withSales = (products: Product[], sales: Record<string, number>): Product[] => {
  const groups: Record<string, number> = {};
  for (const p of products) if (p.variantGroup) groups[p.variantGroup] = (groups[p.variantGroup] ?? 0) + (sales[p.id] ?? 0);
  return products.map((p) => {
    const sold = p.variantGroup ? groups[p.variantGroup] ?? 0 : sales[p.id] ?? 0;
    return sold > 0 ? { ...p, sold } : p;
  });
};

// Base name of a product that belongs to a duration-variant group
export const baseProductName = (p: Product) =>
  p.variantLabel ? p.name.split(" — ")[0] : p.name;

// A product can be bought when it is listed and still has stock; the card uses the same rule.
export const isAvailable = (p: Pick<Product, "inStock" | "stock">) => p.inStock !== false && p.stock !== 0;

// Listings put available products first; unavailable ones stay visible at the end.
export const availableFirst = (a: Product, b: Product) => Number(isAvailable(b)) - Number(isAvailable(a));

export const sortByAvailability = (products: Product[]) => [...products].sort(availableFirst);

// Products shown in listings: hide secondary duration variants, available first
export const listableProducts = (products: Product[]) =>
  sortByAvailability(products.filter((p) => !p.variantGroup || p.variantPrimary));

// All duration variants of a product, ordered
export const variantsOf = (products: Product[], p: Product) =>
  p.variantGroup
    ? products
        .filter((x) => x.variantGroup === p.variantGroup)
        .sort((a, b) => (a.variantSort ?? 0) - (b.variantSort ?? 0))
    : [];
