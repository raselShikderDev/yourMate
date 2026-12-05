export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-lg bg-accent ${className}`} />;
}

export function ProductGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div role="status">
      <span className="sr-only">Loading products</span>
      <div aria-hidden="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }, (_, index) => (
          <div key={index} className="rounded-2xl border border-border bg-card p-3">
            <Skeleton className="aspect-[4/3]" />
            <Skeleton className="mt-4 h-3 w-1/3" />
            <Skeleton className="mt-3 h-5 w-3/4" />
            <Skeleton className="mt-3 mb-2 h-4 w-1/4" />
          </div>
        ))}
      </div>
    </div>
  );
}