import { HeaderSkeleton, PageSkeleton, RowsSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <RowsSkeleton rows={7} />
    </PageSkeleton>
  );
}
