import { CardGridSkeleton, HeaderSkeleton, PageSkeleton, StatGridSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <StatGridSkeleton count={2} className="@4xl/main:grid-cols-2" />
      <CardGridSkeleton count={4} className="@4xl/main:grid-cols-2" />
    </PageSkeleton>
  );
}
