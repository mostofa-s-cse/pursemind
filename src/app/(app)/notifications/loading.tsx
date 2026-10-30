import { HeaderSkeleton, PageSkeleton, RowsSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <RowsSkeleton rows={8} />
    </PageSkeleton>
  );
}
