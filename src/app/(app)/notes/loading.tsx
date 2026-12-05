import { HeaderSkeleton, PageSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      <div className="grid gap-4 @2xl/main:grid-cols-[minmax(16rem,20rem)_minmax(0,1fr)] @4xl/main:grid-cols-[13rem_minmax(16rem,20rem)_minmax(0,1fr)]">
        {/* folders: chips on narrow containers, a card on wide ones */}
        <div className="no-scrollbar flex gap-1.5 overflow-hidden @2xl/main:col-span-2 @4xl/main:col-span-1 @4xl/main:flex-col @4xl/main:gap-1 @4xl/main:rounded-2xl @4xl/main:border @4xl/main:bg-card @4xl/main:p-2">
          {[24, 20, 28, 26].map((w, i) => (
            <Skeleton key={i} className="h-9 shrink-0 rounded-full @4xl/main:w-full @4xl/main:rounded-xl" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
        {/* list */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-6 w-28" />
            <Skeleton className="h-10 w-28 rounded-lg" />
          </div>
          <Skeleton className="h-10 w-full rounded-lg" />
          <Skeleton className="h-4 w-14" />
          <ul className="space-y-1">
            {Array.from({ length: 5 }, (_, i) => (
              <li key={i} className="space-y-2 rounded-xl p-3">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-4/5" />
                <div className="flex gap-2">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3 w-16 rounded-full" />
                </div>
              </li>
            ))}
          </ul>
        </div>
        {/* editor */}
        <div className="hidden min-h-[60dvh] space-y-4 rounded-2xl border bg-card p-6 @2xl/main:block">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-3 w-40" />
          <Skeleton className="h-9 w-64 rounded-lg" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      </div>
    </PageSkeleton>
  );
}
