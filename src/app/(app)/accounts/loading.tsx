import { CardGridSkeleton, HeaderSkeleton, PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <Skeleton className="h-28 rounded-2xl" />
      <CardGridSkeleton />
    </PageSkeleton>
  );
}
