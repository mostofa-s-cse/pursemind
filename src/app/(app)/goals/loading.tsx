import { CardGridSkeleton, HeaderSkeleton, PageSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <CardGridSkeleton count={6} />
    </PageSkeleton>
  );
}
