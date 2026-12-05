import { HeaderSkeleton, PageSkeleton, PanelSkeleton } from "@/components/shared/skeletons";
import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <PageSkeleton>
      <HeaderSkeleton actions={false} />
      {/* summary: tabs, three figures, category bars */}
      <section className="space-y-4 rounded-2xl border bg-card p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <Skeleton className="h-5 w-56" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <div className="flex gap-1.5">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-24 rounded-full" />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
        {[70, 50, 35].map((w) => (
          <div key={w} className="space-y-1.5">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-1.5 rounded-full" style={{ width: `${w}%` }} />
          </div>
        ))}
      </section>
      <PanelSkeleton chart />
      {/* chat: a list of chats beside the conversation */}
      <section className="rounded-2xl border bg-card p-4 sm:p-6">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="mt-2 h-4 w-72 max-w-full" />
        <div className="mt-4 grid gap-4 @3xl/main:grid-cols-[15rem_minmax(0,1fr)]">
          <div className="hidden space-y-2 @3xl/main:block">
            <Skeleton className="h-10 w-full rounded-lg" />
            <Skeleton className="h-3 w-16" />
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-8 w-full rounded-lg" />
            ))}
          </div>
          <div className="space-y-3">
            <div className="flex gap-2">
              {[40, 32, 36].map((w, i) => (
                <Skeleton key={i} className="h-7 rounded-full" style={{ width: `${w * 4}px` }} />
              ))}
            </div>
            <div className="flex gap-2">
              <Skeleton className="h-10 flex-1 rounded-lg" />
              <Skeleton className="h-10 w-12 rounded-lg" />
            </div>
          </div>
        </div>
      </section>
    </PageSkeleton>
  );
}
