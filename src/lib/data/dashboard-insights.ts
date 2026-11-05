import { addDays, format, parseISO, startOfWeek } from "date-fns";
import { daysInclusive, shiftDay, type DateRange } from "@/lib/dates";
import { formatNumber } from "@/lib/money";

/** Pure helpers behind the dashboard's comparisons, insights and heatmap. */

/** The period of the same length right before `range` (this month, so far, against the 30 days before it). */
export function priorRange({ from, to }: DateRange): DateRange {
  const n = daysInclusive(from, to);
  return { from: shiftDay(from, -n), to: shiftDay(from, -1) };
}

/** Percent change from `previous` to `current`, one decimal; null when there is nothing to compare with. */
export function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

/** The share of income that was kept; null without income, negative when more was spent than earned. */
export function savingsRate(income: number, expense: number): number | null {
  return income > 0 ? Math.round(((income - expense) / income) * 1000) / 10 : null;
}

export const avgDaily = (total: number, days: number): number => (days > 0 ? total / days : 0);

export function topSpendDay(daily: Map<string, number>): { date: string; value: number } | null {
  let best: { date: string; value: number } | null = null;
  for (const [date, value] of daily) if (value > 0 && (!best || value > best.value)) best = { date, value };
  return best;
}

/** Each positive part's share of the whole (percent, rounded), in the order given; zero and negative parts are left out. */
export function allocation<K extends string>(parts: { key: K; value: number }[]): { key: K; value: number; percent: number }[] {
  const positive = parts.filter((p) => p.value > 0);
  const total = positive.reduce((s, p) => s + p.value, 0);
  return total > 0 ? positive.map((p) => ({ ...p, percent: Math.round((p.value / total) * 100) })) : [];
}

export type HeatCell = { date: string; value: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };

/**
 * `weeks` columns of 7 days (Saturday first, like the calendar page), the last one holding `endDate`. A day's level
 * (0 to 4) is its spending against the busiest day shown, so the colours always use the whole scale.
 */
export function heatmapWeeks(daily: Map<string, number>, endDate: string, weeks: number): HeatCell[][] {
  const lastStart = startOfWeek(parseISO(endDate), { weekStartsOn: 6 });
  const first = addDays(lastStart, -7 * (weeks - 1));
  const cells: HeatCell[][] = [];
  let max = 0;
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = format(addDays(first, w * 7 + d), "yyyy-MM-dd");
      const future = date > endDate;
      const value = future ? 0 : daily.get(date) ?? 0;
      max = Math.max(max, value);
      col.push({ date, value, level: 0, future });
    }
    cells.push(col);
  }
  for (const col of cells) for (const c of col) if (c.value > 0 && max > 0) c.level = Math.min(4, Math.max(1, Math.ceil((c.value / max) * 4))) as HeatCell["level"];
  return cells;
}

/** Average spending per weekday (index 0 is Saturday, like the heatmap columns), counting only days that have happened. */
export function weekdayAverages(weeks: HeatCell[][]): { index: number; avg: number }[] {
  return Array.from({ length: 7 }, (_, index) => {
    const days = weeks.map((w) => w[index]).filter((c) => c && !c.future);
    const total = days.reduce((s, c) => s + c.value, 0);
    return { index, avg: days.length ? total / days.length : 0 };
  });
}

export type PacePoint = { day: number; date: string; current: number | null; previous: number };

/**
 * Running total of spending, day by day, for the period and for the same days of the period before. Days after `today`
 * have no current value (the line stops where the data does). This is the "am I spending faster than last time?" chart.
 */
export function paceSeries(o: { current: Map<string, number>; previous: Map<string, number>; range: DateRange; prior: DateRange; today: string }): PacePoint[] {
  const n = daysInclusive(o.range.from, o.range.to);
  let cur = 0;
  let prev = 0;
  const out: PacePoint[] = [];
  for (let i = 0; i < n; i++) {
    const date = shiftDay(o.range.from, i);
    prev += o.previous.get(shiftDay(o.prior.from, i)) ?? 0;
    const future = date > o.today;
    if (!future) cur += o.current.get(date) ?? 0;
    out.push({ day: i + 1, date, current: future ? null : cur, previous: prev });
  }
  return out;
}

/** How today's running total compares with the previous period at the same point (percent), null when there is nothing to compare. */
export function paceChange(series: PacePoint[]): number | null {
  const last = [...series].reverse().find((p) => p.current !== null);
  return last && last.current !== null ? pctChange(last.current, last.previous) : null;
}

/** An estimate of the balance at the end of the month: what is there, plus what is scheduled to come in, minus what is scheduled to go out, minus the usual daily spending for the days left. */
export function projectMonthEnd(o: { balance: number; scheduledIn: number; scheduledOut: number; avgDailySpend: number; daysLeft: number }): number {
  return o.balance + o.scheduledIn - o.scheduledOut - o.avgDailySpend * Math.max(0, o.daysLeft);
}

/** Each category's change against the period before; null for a category that had no spending then. */
export function categoryDeltas(current: { categoryId: string | null; total: number }[], previous: { categoryId: string | null; total: number }[]): Map<string | null, number | null> {
  const before = new Map(previous.map((p) => [p.categoryId, p.total]));
  return new Map(current.map((c) => [c.categoryId, pctChange(c.total, before.get(c.categoryId) ?? 0)]));
}

/** morning, afternoon, evening or night for an hour of the day (0 to 23). */
export function greetingKey(hour: number): "morning" | "afternoon" | "evening" | "night" {
  if (hour >= 5 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

/** The first steps that make the app useful, and which of them the user has done. */
export function setupSteps(done: { transactions: boolean; budget: boolean; goal: boolean; recurring: boolean }) {
  const steps = [
    { key: "transaction" as const, done: done.transactions },
    { key: "budget" as const, done: done.budget },
    { key: "goal" as const, done: done.goal },
    { key: "recurring" as const, done: done.recurring },
  ];
  return { steps, done: steps.filter((s) => s.done).length, total: steps.length };
}

/** "+12.5%", "-8%", "0%"; a swing past 999% is shown as "+999%+" so a tiny base cannot print a ten-digit percentage. */
export function formatDeltaPct(change: number, locale: string): string {
  const abs = Math.abs(change);
  const body = abs > 999 ? `${formatNumber(999, locale, 0)}%+` : `${formatNumber(abs, locale, 1)}%`;
  return `${change > 0 ? "+" : change < 0 ? "-" : ""}${body}`;
}
