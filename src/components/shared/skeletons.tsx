import { getT } from "@/i18n/server";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

/**
 * Building blocks for the route `loading.tsx` files. They copy the size and spacing of the real page parts (same
 * rounded cards, same grids) so nothing jumps when the content arrives. Server components: no JS is shipped for them.
 */

/** Wraps a page-shaped skeleton: announces "Loading" once to screen readers and hides the grey blocks from them. */
export async function PageSkeleton({ children, className }: { children: React.ReactNode; className?: string }) {
  const { t } = await getT("common");
  return (
    <div role="status" aria-busy="true" className={cn("space-y-6", className)}>
      <span className="sr-only">{t("state.loading")}</span>
      <div aria-hidden="true" className={cn("space-y-6", className)}>
        {children}
      </div>
    </div>
  );
}

export function HeaderSkeleton({ actions = true }: { actions?: boolean }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {actions && <Skeleton className="h-10 w-36 rounded-lg" />}
    </div>
  );
}

export function StatGridSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:gap-4 @4xl/main:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="size-9 rounded-xl" />
          </div>
          <Skeleton className="mt-3 h-8 w-32" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  );
}

export function PanelSkeleton({ className, chart = false, rows = 0, title = true }: { className?: string; chart?: boolean; rows?: number; title?: boolean }) {
  return (
    <section className={cn("rounded-2xl border bg-card p-4 sm:p-5", className)}>
      {title && (
        <div className="mb-4 flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-14" />
        </div>
      )}
      {chart && <Skeleton className="h-56 w-full rounded-xl" />}
      {rows > 0 && <RowsSkeleton rows={rows} bare />}
    </section>
  );
}

/** Icon + two text lines + an amount, like transaction, transfer and recurring rows. */
export function RowsSkeleton({ rows = 5, bare = false }: { rows?: number; bare?: boolean }) {
  return (
    <ul className={cn("divide-y", !bare && "rounded-2xl border bg-card")}>
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-3 py-3 sm:px-4">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-3/5" />
          </div>
          <Skeleton className="h-4 w-16" />
        </li>
      ))}
    </ul>
  );
}

/** A grid of cards (accounts, goals, budgets, debts). */
export function CardGridSkeleton({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <ul className={cn("grid gap-4 @2xl/main:grid-cols-2 @4xl/main:grid-cols-3", className)}>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="space-y-4 rounded-2xl border bg-card p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 shrink-0 rounded-xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
          <Skeleton className="h-2 w-full rounded-full" />
          <Skeleton className="h-4 w-1/2" />
        </li>
      ))}
    </ul>
  );
}

export function TableSkeleton({ rows = 8, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <div className="flex gap-4 border-b px-4 py-3">
        {Array.from({ length: cols }, (_, i) => (
          <Skeleton key={i} className="h-4 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex items-center gap-4 border-b px-4 py-3.5 last:border-0">
          {Array.from({ length: cols }, (_, c) => (
            <Skeleton key={c} className={cn("h-4 flex-1", c === 0 && "max-w-24")} />
          ))}
        </div>
      ))}
    </div>
  );
}

/** A row of filter chips (period filter, view tabs): same size and scroll behaviour as the real chips. */
export function FiltersSkeleton({ count = 5 }: { count?: number }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-hidden px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="h-9 w-24 shrink-0 rounded-xl" />
      ))}
    </div>
  );
}

export function MonthNavSkeleton() {
  return (
    <div className="flex items-center justify-between rounded-2xl border bg-card px-2 py-1.5">
      <Skeleton className="size-10 rounded-xl" />
      <Skeleton className="h-5 w-32" />
      <Skeleton className="size-10 rounded-xl" />
    </div>
  );
}

/** The big gradient summary cards at the top of debts and transfers (same radius and padding as the real ones). */
export function SummaryCardsSkeleton({ count = 2 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="rounded-[1.4rem] border bg-card p-4 sm:p-5">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="size-9 rounded-xl" />
          </div>
          <Skeleton className="mt-5 h-8 w-32" />
        </div>
      ))}
    </div>
  );
}

/** Search box, a grid of selects or date pickers and, optionally, a row of preset chips, inside the filter card. */
export function FilterBarSkeleton({ controls = 3, chips = 0, className }: { controls?: number; chips?: number; className?: string }) {
  return (
    <div className="space-y-3 rounded-2xl border bg-card p-3 sm:p-4">
      <Skeleton className="h-10 w-full rounded-lg" />
      <div className={cn("grid grid-cols-2 gap-2 md:grid-cols-3", className)}>
        {Array.from({ length: controls }, (_, i) => (
          <Skeleton key={i} className="h-10 rounded-lg" />
        ))}
      </div>
      {chips > 0 && (
        <div className="flex gap-1.5">
          {Array.from({ length: chips }, (_, i) => (
            <Skeleton key={i} className="h-7 w-20 rounded-full" />
          ))}
        </div>
      )}
    </div>
  );
}

/** Days with a header strip each and slim rows under it (transfers). */
export function DayListSkeleton({ days = 3, rows = [1, 2, 2] }: { days?: number; rows?: number[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      {Array.from({ length: days }, (_, d) => (
        <div key={d} className="border-t first:border-t-0">
          <div className="flex items-center justify-between gap-3 bg-muted/50 px-3 py-2.5 sm:px-4">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-40" />
          </div>
          <ul className="divide-y">
            {Array.from({ length: rows[d % rows.length] }, (_, r) => (
              <li key={r} className="flex items-center gap-3 px-3 py-2.5 sm:px-4">
                <div className="flex shrink-0 items-center">
                  <Skeleton className="size-9 rounded-xl" />
                  <Skeleton className="-ms-2 size-9 rounded-xl" />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
                <div className="space-y-1.5">
                  <Skeleton className="ms-auto h-4 w-16" />
                  <Skeleton className="ms-auto h-3 w-12" />
                </div>
                <Skeleton className="size-7 rounded-lg" />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Search, filter pills and one row per person: avatar, name and detail line, balance, chevron (debts). */
export function PeopleListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-4">
      <div className="space-y-3">
        <Skeleton className="h-10 w-full rounded-lg" />
        <div className="flex flex-wrap gap-1.5">
          {[16, 28, 20, 24].map((w, i) => (
            <Skeleton key={i} className="h-8 rounded-full" style={{ width: `${w * 4}px` }} />
          ))}
        </div>
      </div>
      <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
        {Array.from({ length: rows }, (_, i) => (
          <li key={i} className="flex items-center gap-3 px-3 py-3 sm:px-4">
            <Skeleton className="size-10 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="ms-auto h-4 w-16" />
              <Skeleton className="ms-auto h-3 w-12" />
            </div>
            <Skeleton className="size-4 rounded" />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The "Showing x of y" footer with the page-size select and the page buttons. */
export function PaginationSkeleton() {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1">
      <Skeleton className="h-4 w-32" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-9 w-20 rounded-lg" />
        <Skeleton className="h-4 w-20" />
        <div className="flex gap-1">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className={cn("size-9 rounded-lg", i % 3 === 0 && "max-sm:hidden")} />
          ))}
        </div>
      </div>
    </div>
  );
}
