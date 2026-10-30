import { CardGridSkeleton, HeaderSkeleton, MonthNavSkeleton, PageSkeleton, StatGridSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <MonthNavSkeleton />
      <StatGridSkeleton count={3} className="@4xl/main:grid-cols-3" />
      <CardGridSkeleton count={6} />
    </PageSkeleton>
  );
}
