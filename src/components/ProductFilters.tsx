import { useId, useRef, useState } from "react";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { t, useLanguage } from "@/lib/i18n";
import { durationLabel, type ListingSearch } from "@/lib/product-listing";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";

export function ProductFilters({
  search,
  durations,
  onChange,
  onReset,
  showSearch = true,
}: {
  search: ListingSearch;
  durations: number[];
  onChange: (patch: ListingSearch) => void;
  onReset: () => void;
  showSearch?: boolean;
}) {
  const language = useLanguage((s) => s.language);
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const activeCount = [search.q, search.available, search.sort, search.duration].filter(
    Boolean,
  ).length;

  // Clearing filters changes the list height; keep the panel where it was on
  // screen instead of letting the page jump (routes already use resetScroll: false).
  const handleReset = () => {
    const top = rootRef.current?.getBoundingClientRect().top;
    onReset();
    if (top === undefined) return;
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const nextTop = rootRef.current?.getBoundingClientRect().top;
        if (nextTop !== undefined && Math.abs(nextTop - top) > 1) window.scrollBy(0, nextTop - top);
      }),
    );
  };

  return (
    <div
      ref={rootRef}
      className="card-neon mb-6 min-w-0 rounded-2xl p-4"
      data-testid="product-filters"
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-1 text-sm font-bold text-primary"
      >
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4" aria-hidden />
          {t(open ? "طي الفلاتر" : "إظهار الفلاتر")}
          {activeCount > 0 && (
            <span
              className="rounded-full bg-primary px-2 py-0.5 text-xs font-black text-primary-foreground"
              aria-label={`${activeCount} ${t("فلاتر نشطة")}`}
            >
              {activeCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-5 w-5 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          aria-hidden
        />
      </button>
      <div
        id={panelId}
        hidden={!open}
        className={`mt-3 min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4 ${open ? "grid" : "hidden"}`}
      >
        {showSearch && (
          <label className="min-w-0 text-sm sm:col-span-2 lg:col-span-4">
            <span className="mb-1.5 block">{t("البحث في المنتجات")}</span>
            <input
              type="search"
              value={search.q ?? ""}
              onChange={(e) => onChange({ q: e.target.value || undefined })}
              placeholder={t("ابحث عن منتج، لعبة، اشتراك...")}
              className="h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-3 text-sm outline-hidden focus:border-primary"
            />
          </label>
        )}
        <label className="flex min-h-11 items-center gap-2 self-end rounded-xl border border-border px-3 text-sm">
          <input
            type="checkbox"
            checked={!!search.available}
            onChange={(e) => onChange({ available: e.target.checked || undefined })}
            className="h-4 w-4 accent-primary"
          />
          {t("المتاح فقط")}
        </label>
        <div className="min-w-0">
          <span className="mb-1.5 block text-sm">{t("ترتيب السعر")}</span>
          <Select
            dir={language === "ar" ? "rtl" : "ltr"}
            value={search.sort ?? "default"}
            onValueChange={(value) => onChange({ sort: value === "default" ? undefined : value })}
          >
            <SelectTrigger
              aria-label={t("ترتيب السعر")}
              className="h-11 rounded-xl border-border bg-surface"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">{t("الترتيب الافتراضي")}</SelectItem>
              <SelectItem value="price-asc">{t("السعر: من الأقل إلى الأعلى")}</SelectItem>
              <SelectItem value="price-desc">{t("السعر: من الأعلى إلى الأقل")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="min-w-0">
          <span className="mb-1.5 block text-sm">{t("مدة الاشتراك")}</span>
          <Select
            dir={language === "ar" ? "rtl" : "ltr"}
            value={search.duration ?? "all"}
            onValueChange={(value) => onChange({ duration: value === "all" ? undefined : value })}
          >
            <SelectTrigger
              aria-label={t("مدة الاشتراك")}
              className="h-11 rounded-xl border-border bg-surface"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("كل المدد")}</SelectItem>
              {durations.map((days) => (
                <SelectItem key={days} value={String(days)}>
                  {t(durationLabel(days))}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="min-h-11 self-end rounded-xl border border-primary/30 px-3 text-sm text-primary hover:bg-primary/10"
        >
          {t("مسح الفلاتر")}
        </button>
      </div>
    </div>
  );
}

export function EmptyProducts() {
  useLanguage();
  return (
    <p className="card-neon rounded-3xl p-10 text-center text-muted-foreground" role="status">
      {t("لا توجد منتجات تطابق اختياراتك. جرّب تغيير الفلاتر أو مسحها.")}
    </p>
  );
}
