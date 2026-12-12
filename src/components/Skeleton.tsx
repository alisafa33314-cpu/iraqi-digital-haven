// Lightweight skeleton placeholders shown while data loads
export const productGrid = "grid grid-cols-1 min-[520px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4";

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className={productGrid} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-neon rounded-2xl p-4">
          <div className="h-14 w-14 rounded-xl skeleton" />
          <div className="mt-4 h-4 rounded skeleton" />
          <div className="mt-2 h-3 w-2/3 rounded skeleton" />
          <div className="mt-5 h-10 rounded-xl skeleton" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 6, className = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" }: { count?: number; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-neon rounded-2xl p-4 sm:p-5 flex flex-col items-start gap-6">
          <div className="w-10 h-10 rounded-xl skeleton" />
          <div className="w-full space-y-2">
            <div className="h-4 w-20 rounded skeleton" />
            <div className="h-3 w-12 rounded skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}
