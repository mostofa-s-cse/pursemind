import { FilterBarSkeleton, HeaderSkeleton, PageSkeleton, PaginationSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton className="space-y-5">
      <HeaderSkeleton />
      <FilterBarSkeleton controls={6} className="xl:grid-cols-6" />
      <TableSkeleton rows={10} cols={5} />
      <PaginationSkeleton />
    </PageSkeleton>
  );
}
