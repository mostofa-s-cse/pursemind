import { HeaderSkeleton, MonthNavSkeleton, PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <MonthNavSkeleton />
      <div className="grid grid-cols-7 gap-1.5">
        {Array.from({ length: 35 }, (_, i) => (
          <Skeleton key={i} className="h-20 rounded-xl sm:h-24" />
        ))}
      </div>
    </PageSkeleton>
  );
}
