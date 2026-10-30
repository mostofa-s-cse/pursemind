import { HeaderSkeleton, PageSkeleton, TableSkeleton } from "@/components/shared/skeletons";

/** Admin pages: a heading and a table-shaped placeholder. */
export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <TableSkeleton rows={8} cols={4} />
    </PageSkeleton>
  );
}
