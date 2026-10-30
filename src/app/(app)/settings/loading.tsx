import { HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <div className="flex gap-3 border-b pb-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-6 w-24" />
        ))}
      </div>
      <div className="grid gap-4 @4xl/main:grid-cols-2">
        <PanelSkeleton rows={0} chart />
        <PanelSkeleton rows={0} chart />
      </div>
    </PageSkeleton>
  );
}
