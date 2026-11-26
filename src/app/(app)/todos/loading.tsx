import { HeaderSkeleton, PageSkeleton, RowsSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <Skeleton className="h-10 w-full rounded-lg" />
      <RowsSkeleton rows={6} />
    </PageSkeleton>
  );
}
