/** Kerangka berdenyut selama data dimuat, agar halaman tidak terlihat macet. */
export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl border border-garis bg-kertas ${className}`} />;
}

export function SkeletonList({ rows = 4, rowClass = "h-20" }: { rows?: number; rowClass?: string }) {
  return (
    <div className="space-y-3" role="status" aria-label="Memuat data">
      {Array.from({ length: rows }, (_, i) => <SkeletonBlock key={i} className={rowClass} />)}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <div className="space-y-8" role="status" aria-label="Memuat data">
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <SkeletonBlock key={i} className="h-32" />)}
      </div>
      <div className="grid gap-8 xl:grid-cols-[1fr_22rem]">
        <div className="space-y-3">
          <SkeletonBlock className="h-40" />
          <SkeletonBlock className="h-64" />
        </div>
        <SkeletonBlock className="h-80" />
      </div>
    </div>
  );
}
