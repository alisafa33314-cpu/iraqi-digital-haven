import { isAvailable, listableProducts, type Category, type Product } from "./data";
import { t } from "./i18n";

export type ListingSearch = { cat?: string; q?: string; available?: boolean; sort?: string; duration?: string };
export function listingSearch(s: Record<string, unknown>): ListingSearch {
  return {
    ...(typeof s["cat"] === "string" && s["cat"] ? { cat: s["cat"] } : {}),
    ...(typeof s["q"] === "string" && s["q"] ? { q: s["q"] } : {}),
    ...(s["available"] === true || s["available"] === "true" ? { available: true } : {}),
    ...(typeof s["sort"] === "string" && ["price-asc", "price-desc"].includes(s["sort"]) ? { sort: s["sort"] } : {}),
    ...(typeof s["duration"] === "string" && s["duration"] ? { duration: s["duration"] } : {}),
  };
}

export const normalizeText = (text: string) => text.toLowerCase()
  .replace(/[٠-٩]/g, (c) => String("٠١٢٣٤٥٦٧٨٩".indexOf(c)))
  .replace(/[۰-۹]/g, (c) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(c)))
  .replace(/[\u064B-\u065F\u0670ـ]/g, "").replace(/[أإآ]/g, "ا")
  .replace(/\s+/g, " ").trim();

const counts: Record<string, number> = { واحد: 1, واحدة: 1, اثنين: 2, اثنان: 2, اثنتين: 2, ثلاث: 3, ثلاثة: 3, اربع: 4, اربعة: 4, خمس: 5, خمسة: 5, ست: 6, ستة: 6, سبع: 7, سبعة: 7, ثمان: 8, ثمانية: 8, تسع: 9, تسعة: 9, عشر: 10, عشرة: 10, one: 1, two: 2, three: 3, six: 6, twelve: 12 };
// Token boundaries prevent numbers of devices or "4k" from becoming durations.
const durationPattern = /(?:^|[^\p{L}\p{N}])(?:(\d+|واحد|واحدة|اثنين|اثنان|اثنتين|ثلاثة|ثلاث|اربعة|اربع|خمسة|خمس|ستة|ست|سبعة|سبع|ثمانية|ثمان|تسعة|تسع|عشرة|عشر|one|two|three|six|twelve)\s*[-–]?\s*)?(اشهر|شهور|شهرين|شهران|شهر|شهري|سنوات|سنتين|سنتان|سنة|سنه|عام|سنوي|ايام|يومين|يومان|يوم|days?|months?|years?|monthly|annual|yearly)(?=$|[^\p{L}\p{N}])/gu;

export const withoutDuration = (text: string) => normalizeText(text).replace(durationPattern, " ");

function durationsIn(text: string): number[] {
  const normalized = normalizeText(text);
  return [...normalized.matchAll(durationPattern)].map((m) => {
    const unit = m[2];
    if (!m[1] && /^(اشهر|شهور|سنوات|ايام|days|months|years)$/.test(unit)) return 0;
    const count = m[1] ? (counts[m[1]] ?? Number(m[1])) : /^(شهرين|شهران|سنتين|سنتان|يومين|يومان)$/.test(unit) ? 2 : 1;
    if (!Number.isFinite(count) || count <= 0) return 0;
    if (/^(day|يوم|ايام)/.test(unit)) return count === 360 ? 365 : count;
    if (/^(year|annual|سن|عام)/.test(unit)) return count * 365;
    return count === 12 ? 365 : count * 30;
  }).filter((n) => n > 0);
}

export function productDuration(p: Pick<Product, "name" | "description" | "variantLabel">): number | null {
  for (const text of [p.variantLabel ?? "", p.name]) {
    const values = [...new Set(durationsIn(text))];
    if (values.length) return values.length === 1 ? values[0] : null;
  }
  // Descriptions may mention warranties, release schedules or trials. Only
  // an explicitly labelled subscription duration is safe to use as fallback.
  const lines = normalizeText(p.description).match(/(?:المدة|مدة الاشتراك|مدة|subscription duration|duration)\s*[:：-]?\s*[^\n.!✅]{1,50}/g) ?? [];
  const values = [...new Set(lines.flatMap(durationsIn))];
  return values.length === 1 ? values[0] : null;
}

export const durationLabel = (days: number) => days === 365 ? "سنة" : days === 30 ? "شهر" : days % 30 === 0 ? `${days / 30} أشهر` : `${days} يوم`;
export const durationSlug = (days: number) => days % 365 === 0 ? `${days / 365}-year${days === 365 ? "" : "s"}` : days % 30 === 0 ? `${days / 30}-month${days === 30 ? "" : "s"}` : `${days}-days`;
export function durationOptions(products: Product[]) {
  return [...new Set(products.map(productDuration).filter((d): d is number => d !== null))].sort((a, b) => a - b);
}

export function filterProducts(products: Product[], categories: Category[], search: ListingSearch): Product[] {
  const query = normalizeText(search.q ?? "");
  const hasCategory = categories.some((c) => c.slug === search.cat);
  const matches = products.filter((p) => {
    if (hasCategory && p.categorySlug !== search.cat) return false;
    if (search.available && !isAvailable(p)) return false;
    if (search.duration && String(productDuration(p)) !== search.duration) return false;
    if (!query) return true;
    const category = categories.find((c) => c.slug === p.categorySlug)?.name ?? "";
    return [p.name, p.description, category, t(p.name), t(p.description), t(category)].some((text) => normalizeText(text).includes(query));
  });
  // Keep existing group cards by default, but show the matching duration
  // variant when a specific duration is requested (with its real price).
  const list = search.duration ? [...matches] : listableProducts(matches);
  if (search.sort === "price-asc") return list.sort((a, b) => a.price - b.price);
  if (search.sort === "price-desc") return list.sort((a, b) => b.price - a.price);
  return search.duration ? list.sort((a, b) => Number(isAvailable(b)) - Number(isAvailable(a))) : list;
}