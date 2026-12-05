import { HeaderSkeleton, PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

function SectionSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 px-1">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-6 rounded-full" />
      </div>
      <ul className="divide-y rounded-2xl border bg-card p-1">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-3 px-2 py-3">
            <Skeleton className="size-5 shrink-0 rounded-full" />
            <Skeleton className="h-4 flex-1" style={{ maxWidth: `${55 + ((i * 17) % 30)}%` }} />
            <Skeleton className="h-5 w-16 rounded-full" />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Loading() {
  return (
    <PageSkeleton className="space-y-5">
      <HeaderSkeleton actions={false} />
      <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
        <Skeleton className="size-14 shrink-0 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-48" />
        </div>
      </div>
      <div className="space-y-3 rounded-2xl border bg-card p-3 sm:p-4">
        <div className="flex gap-2">
          <Skeleton className="h-10 flex-1 rounded-lg" />
          <Skeleton className="h-10 w-24 rounded-lg" />
        </div>
        <div className="flex gap-1.5">
          {[16, 14, 20, 24].map((w, i) => (
            <Skeleton key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
      </div>
      <div className="flex gap-1.5">
        {[18, 20, 14].map((w, i) => (
          <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${w * 4}px` }} />
        ))}
      </div>
      <SectionSkeleton rows={2} />
      <SectionSkeleton rows={3} />
    </PageSkeleton>
  );
}
