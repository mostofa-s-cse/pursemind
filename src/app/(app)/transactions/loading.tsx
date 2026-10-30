import { FiltersSkeleton, HeaderSkeleton, PageSkeleton, TableSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <FiltersSkeleton count={6} />
      <TableSkeleton rows={10} cols={5} />
    </PageSkeleton>
  );
}
