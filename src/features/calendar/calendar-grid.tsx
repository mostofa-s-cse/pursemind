import Link from "next/link";
import { BellIcon, ListChecksIcon } from "lucide-react";
import { getT } from "@/i18n/server";
import { calendarHeat, type DayCell } from "@/lib/data/calendar-insights";
import { formatDate } from "@/lib/dates";
import { formatMoney, formatNumber, intlLocale } from "@/lib/money";
import { cn } from "@/lib/utils";

type Day = { income: number; expense: number };

/**
 * The month as a grid. A day's background deepens with what was spent that day (against the busiest day), Friday and
 * Saturday are tinted as the weekend, today is a filled number, and a bell shows bills or debts due. On phones a cell
 * shows dots instead of amounts (they would be cut off); the amounts are in the day panel and in each cell's tooltip.
 */
export async function CalendarGrid({ month, cells, byDay, dueByDay, todoDays, maxExpense, selected, now }: {
  month: string;
  cells: DayCell[];
  byDay: Map<string, Day>;
  dueByDay: Map<string, number>;
  /** Dates with at least one open todo. */
  todoDays: string[];
  maxExpense: number;
  selected: string | null;
  now: string;
}) {
  const { t, lng } = await getT("finance");
  const { t: tc } = await getT("common");
  const { t: tt } = await getT("todos");
  const hasTodo = new Set(todoDays);
  const weekdays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 9, 24 + i)); // 24 Oct 2026 is a Saturday: the week starts there
    return new Intl.DateTimeFormat(intlLocale(lng), { weekday: "short", timeZone: "UTC" }).format(d);
  });

  return (
    <section className="panel-surface fade-up rounded-3xl border p-2 sm:p-5">
      <div className="grid grid-cols-7 gap-1 pb-2 text-center text-[0.7rem] font-medium text-muted-foreground sm:gap-1.5 sm:text-xs" aria-hidden="true">
        {weekdays.map((w, i) => (
          <span key={w} className={cn("font-display font-semibold", (i === 0 || i === 6) && "text-expense/80")}>{w}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
        {cells.map((c, i) => {
          if (!c) return <span key={`b${i}`} aria-hidden="true" />;
          const f = byDay.get(c.date);
          const due = dueByDay.get(c.date) ?? 0;
          const isToday = c.date === now;
          const isSel = c.date === selected;
          const heat = calendarHeat(f?.expense ?? 0, maxExpense);
          const label = [
            formatDate(c.date, lng, "long"),
            f?.expense ? `${tc("kind.expense")} ${formatMoney(f.expense, lng)}` : null,
            f?.income ? `${tc("kind.income")} ${formatMoney(f.income, lng)}` : null,
            due ? `${t("calendar.due")}: ${due}` : null,
            hasTodo.has(c.date) ? tt("calendar.legend") : null,
          ].filter(Boolean).join(", ");
          return (
            <Link
              key={c.date}
              href={`/calendar?month=${month.slice(0, 7)}&day=${c.date}`}
              scroll={false}
              aria-label={label}
              title={label}
              aria-current={isToday ? "date" : undefined}
              aria-pressed={isSel}
              style={{ "--d": `${Math.min(i * 9, 360)}ms` } as React.CSSProperties}
              className={cn(
                "pop-in group relative flex min-h-14 flex-col items-start overflow-hidden rounded-xl border p-1.5 text-start transition-all hover:-translate-y-px hover:shadow-md sm:min-h-[5.25rem] sm:p-2",
                heat > 0 ? `cal-heat-${heat}` : c.weekend ? "bg-muted/40" : "bg-card",
                isSel ? "border-primary bg-primary/10 ring-2 ring-primary/40" : "border-transparent hover:border-border",
              )}
            >
              <span className="flex w-full items-start justify-between">
                <span className={cn("num text-xs font-semibold sm:text-sm", isToday ? "grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#1fb584] to-[#0b6b52] text-white shadow-sm" : c.weekend && "text-muted-foreground")}>
                  {formatNumber(c.day, lng, 0)}
                </span>
                {hasTodo.has(c.date) && (
                  <span className="inline-flex items-center rounded-full bg-primary/15 p-0.5 text-primary" title={tt("calendar.legend")}>
                    <ListChecksIcon className="size-2.5 sm:size-3" aria-hidden="true" />
                  </span>
                )}
                {due > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-warning/20 px-1 py-px text-[0.6rem] font-semibold text-warning sm:px-1.5 sm:text-[0.65rem]">
                    <BellIcon className="size-2.5 sm:size-3" aria-hidden="true" />
                    <span className="max-sm:sr-only">{formatNumber(due, lng, 0)}</span>
                  </span>
                )}
              </span>

              {/* phones: dots; larger screens: amounts */}
              <span className="mt-auto flex gap-1 sm:hidden" aria-hidden="true">
                {f?.income ? <span className="size-1.5 rounded-full bg-income" /> : null}
                {f?.expense ? <span className="size-1.5 rounded-full bg-expense" /> : null}
              </span>
              <span className="mt-auto hidden w-full flex-col sm:flex" aria-hidden="true">
                {f?.income ? <span className="num truncate text-xs font-semibold text-income">+{formatNumber(f.income, lng, 0)}</span> : null}
                {f?.expense ? <span className="num truncate text-xs font-semibold text-expense">−{formatNumber(f.expense, lng, 0)}</span> : null}
              </span>
            </Link>
          );
        })}
      </div>

      <ul className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 px-1 text-xs text-muted-foreground">
        <li className="flex items-center gap-1.5">
          <span className="flex gap-0.5" aria-hidden="true">
            {[1, 2, 3, 4].map((l) => (<span key={l} className={cn("size-3 rounded-[0.25rem] border border-border/40", `cal-heat-${l}`)} />))}
          </span>
          {t("calendar.legendHeat")}
        </li>
        <li className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-warning" aria-hidden="true" />{t("calendar.dueLegend")}</li>
        <li className="flex items-center gap-1.5"><ListChecksIcon className="size-3 text-primary" aria-hidden="true" />{tt("calendar.legend")}</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-[0.25rem] bg-muted/60" aria-hidden="true" />{t("calendar.weekend")}</li>
      </ul>
    </section>
  );
}
