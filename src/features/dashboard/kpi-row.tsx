import { cn } from "@/lib/utils";

/** A row of KpiCards: swipeable on phones and tablets (cards keep a readable width), an even grid on desktop. */
export function KpiRow({ cols, children }: { cols: 3 | 4; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 @4xl/main:mx-0 @4xl/main:grid @4xl/main:gap-4 @4xl/main:overflow-visible @4xl/main:px-0",
        cols === 4 ? "@4xl/main:grid-cols-4" : "@4xl/main:grid-cols-3",
      )}
    >
      {children}
    </div>
  );
}
