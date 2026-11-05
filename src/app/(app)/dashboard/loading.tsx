import { FiltersSkeleton, HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

/** Mirrors the dashboard: hero and health, headline numbers, insights, charts, lists. Same grids, so nothing jumps. */
export default function Loading() {
  const kpis = "no-scrollbar -mx-4 flex gap-3 overflow-hidden px-4 @4xl/main:mx-0 @4xl/main:grid @4xl/main:grid-cols-4 @4xl/main:gap-4 @4xl/main:px-0 sm:-mx-6 sm:px-6";
  return (
    <PageSkeleton className="space-y-5 sm:space-y-6">
      <HeaderSkeleton actions={false} />
      <FiltersSkeleton count={6} />
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Skeleton className="h-80 rounded-3xl" />
        <PanelSkeleton className="hidden h-80 @4xl/main:block" chart title />
      </div>
      <div className="flex gap-3 @4xl/main:hidden">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-24 flex-1 rounded-2xl" />
        ))}
      </div>
      <div className={kpis}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-36 min-w-[70%] rounded-2xl sm:min-w-64 @4xl/main:min-w-0" />
        ))}
      </div>
      <div className={kpis}>
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-20 min-w-[68%] rounded-2xl sm:min-w-56 @4xl/main:min-w-0" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <PanelSkeleton chart />
        <div className="grid gap-4">
          <PanelSkeleton rows={3} />
          <PanelSkeleton rows={1} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-2">
        <PanelSkeleton chart />
        <PanelSkeleton chart />
      </div>
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <PanelSkeleton rows={5} />
        <div className="grid gap-4">
          <PanelSkeleton rows={2} />
          <PanelSkeleton rows={1} />
        </div>
      </div>
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-2">
        <PanelSkeleton chart />
        <PanelSkeleton rows={7} />
      </div>
    </PageSkeleton>
  );
}
