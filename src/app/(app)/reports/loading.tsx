import { FiltersSkeleton, HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the reports page: title with the export button, view tabs, period chips, headline numbers, chart, table. */
export default function Loading() {
  return (
    <PageSkeleton className="space-y-5">
      <HeaderSkeleton />
      <FiltersSkeleton count={5} />
      <FiltersSkeleton count={6} />
      <div className="no-scrollbar -mx-4 flex gap-3 overflow-hidden px-4 @4xl/main:mx-0 @4xl/main:grid @4xl/main:grid-cols-3 @4xl/main:gap-4 @4xl/main:px-0 sm:-mx-6 sm:px-6">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-36 min-w-[70%] rounded-2xl sm:min-w-64 @4xl/main:min-w-0" />
        ))}
      </div>
      <PanelSkeleton chart />
      <PanelSkeleton rows={6} />
    </PageSkeleton>
  );
}
