import { HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <div className="grid gap-4 @4xl/main:grid-cols-2">
        {Array.from({ length: 6 }, (_, i) => (
          <PanelSkeleton key={i} chart />
        ))}
      </div>
    </PageSkeleton>
  );
}
