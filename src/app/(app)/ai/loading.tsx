import { HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <PanelSkeleton chart />
      <PanelSkeleton rows={3} />
    </PageSkeleton>
  );
}
