// Lightweight skeleton placeholders shown while data loads
export const productGrid = "grid grid-cols-2 gap-3 lg:grid-cols-4";

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className={productGrid} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-neon overflow-hidden rounded-3xl">
          <div className="aspect-[1/1.05] w-full skeleton" />
          <div className="p-4">
            <div className="h-4 rounded skeleton" />
            <div className="mt-2 h-3 w-2/3 rounded skeleton" />
            <div className="mt-5 h-10 rounded-full skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonCards({ count = 6, className = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3" }: { count?: number; className?: string }) {
  return (
    <div className={className} aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card-neon flex aspect-square flex-col justify-between rounded-3xl p-4">
          <div className="h-5 w-24 rounded skeleton" />
          <div className="h-4 w-16 rounded skeleton" />
        </div>
      ))}
    </div>
  );
}
