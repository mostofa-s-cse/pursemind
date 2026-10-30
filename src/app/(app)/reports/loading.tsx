import { FiltersSkeleton, HeaderSkeleton, PageSkeleton, PanelSkeleton, StatGridSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <FiltersSkeleton count={5} />
      <StatGridSkeleton count={3} className="grid-cols-3 @4xl/main:grid-cols-3" />
      <PanelSkeleton chart />
      <PanelSkeleton rows={5} />
    </PageSkeleton>
  );
}
