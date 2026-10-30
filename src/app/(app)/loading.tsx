import { HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";

/** Fallback for any signed-in page without its own loading screen. */
export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <PanelSkeleton chart />
    </PageSkeleton>
  );
}
