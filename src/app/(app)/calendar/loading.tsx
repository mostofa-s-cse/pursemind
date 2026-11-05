import { HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the calendar: month bar with totals, the grid, and the day panel beside it on desktop. */
export default function Loading() {
  return (
    <PageSkeleton className="space-y-5">
      <HeaderSkeleton actions={false} />
      <Skeleton className="h-36 rounded-2xl" />
      <div className="grid grid-cols-1 items-start gap-4 @4xl/main:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-7 gap-1 rounded-2xl border bg-card p-2 sm:gap-1.5 sm:p-4">
          {Array.from({ length: 35 }, (_, i) => (
            <Skeleton key={i} className="h-14 rounded-xl sm:h-24" />
          ))}
        </div>
        <PanelSkeleton rows={4} />
      </div>
    </PageSkeleton>
  );
}
