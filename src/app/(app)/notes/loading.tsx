import { HeaderSkeleton, PageSkeleton, RowsSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <div className="grid gap-4 @2xl/main:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)]">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full rounded-lg" />
          <RowsSkeleton rows={6} />
        </div>
        <Skeleton className="hidden min-h-[60dvh] rounded-2xl @2xl/main:block" />
      </div>
    </PageSkeleton>
  );
}
