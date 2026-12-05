import { DayListSkeleton, FilterBarSkeleton, HeaderSkeleton, PageSkeleton, PaginationSkeleton, SummaryCardsSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton className="space-y-5">
      <HeaderSkeleton />
      <SummaryCardsSkeleton />
      <FilterBarSkeleton controls={3} chips={2} />
      <DayListSkeleton />
      <PaginationSkeleton />
    </PageSkeleton>
  );
}
