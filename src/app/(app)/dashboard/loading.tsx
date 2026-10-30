import { FiltersSkeleton, HeaderSkeleton, PageSkeleton, PanelSkeleton, StatGridSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <FiltersSkeleton count={6} />
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Skeleton className="h-72 rounded-3xl" />
        <PanelSkeleton className="h-72" chart title />
      </div>
      <StatGridSkeleton />
      <StatGridSkeleton count={2} className="@4xl/main:grid-cols-2" />
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <PanelSkeleton chart />
        <PanelSkeleton rows={3} />
      </div>
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-2">
        <PanelSkeleton chart />
        <PanelSkeleton chart />
      </div>
      <div className="grid grid-cols-1 gap-4 @4xl/main:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <PanelSkeleton rows={5} />
        <PanelSkeleton rows={3} />
      </div>
    </PageSkeleton>
  );
}
