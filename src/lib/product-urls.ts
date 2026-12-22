import { durationSlug, normalizeText, productDuration, withoutDuration } from "./product-listing";
import type { Product } from "./data";

type NamedProduct = Pick<Product, "id" | "name" | "description"> & Partial<Pick<Product, "variantLabel">>;
const brands: [RegExp, string][] = [
  [/برايم فيديو/g, "prime video"], [/نتفلكس|نتفليكس/g, "netflix"], [/شاهد/g, "shahid"],
  [/نوربلاي|نور بلاي/g, "noorplay"], [/كرانشي رول|كرانشيroll/g, "crunchyroll"],
  [/دزني بلس|ديزني بلس/g, "disney plus"], [/رايزر جولد/g, "razer gold"],
];
const letters: Record<string, string> = { ا: "a", ب: "b", ت: "t", ث: "th", ج: "j", ح: "h", خ: "kh", د: "d", ذ: "dh", ر: "r", ز: "z", س: "s", ش: "sh", ص: "s", ض: "d", ط: "t", ظ: "z", ع: "a", غ: "gh", ف: "f", ق: "q", ك: "k", ل: "l", م: "m", ن: "n", ه: "h", و: "w", ي: "y", ى: "a", ة: "a", ء: "", ئ: "y", ؤ: "w" };

export function productSlug(p: NamedProduct): string {
  let text = normalizeText(p.name);
  for (const [pattern, replacement] of brands) text = text.replace(pattern, replacement);
  text = withoutDuration(text);
  const words = [...text.normalize("NFKD")].map((c) => letters[c] ?? c).join("").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100).replace(/-$/g, "") || "product";
  const duration = productDuration(p);
  // Immutable full identity makes even identical names unique; no catalog
  // ordering, browser storage or schema needed. Old name slugs also resolve.
  return `${words}${duration ? `-${durationSlug(duration)}` : ""}--${p.id}`;
}

const uuidPattern = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function productIdFromPath(path: string): string | null {
  if (uuidPattern.test(path)) return path.toLowerCase();
  const suffix = path.split("--").pop() ?? "";
  return uuidPattern.test(suffix) ? suffix.toLowerCase() : null;
}
export const resolveProduct = (products: Product[], path: string) => products.find((p) => p.id === path || p.id === productIdFromPath(path) || productSlug(p) === path);
export const productCanonical = (p: NamedProduct) => `https://fpistor.com/product/${productSlug(p)}`;
export const productDescription = (p: Pick<Product, "name" | "description">) =>
  (p.description.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim() || `اطلب ${p.name} من FPI STORE بالدينار العراقي.`).slice(0, 160);