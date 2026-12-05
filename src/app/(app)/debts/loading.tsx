import { HeaderSkeleton, PageSkeleton, PeopleListSkeleton, SummaryCardsSkeleton } from "@/components/shared/skeletons";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton />
      <SummaryCardsSkeleton />
      <PeopleListSkeleton rows={5} />
    </PageSkeleton>
  );
}
