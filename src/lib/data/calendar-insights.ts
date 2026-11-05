import { addDays, format, getDay, parseISO, startOfMonth } from "date-fns";
import { sumMoney, subMoney } from "@/lib/money";

/** Pure helpers for the financial calendar page. */

export type DayCell = { date: string; day: number; weekend: boolean } | null;

/**
 * The month as whole weeks, Saturday first (the Bangladeshi week): blanks before the 1st and after the last day, so the
 * grid always has complete rows. Friday and Saturday are the weekend.
 */
export function monthCells(month: string): DayCell[] {
  const first = startOfMonth(parseISO(month));
  const lead = (getDay(first) + 1) % 7;
  const next = startOfMonth(addDays(first, 31 + 1));
  const days = Math.round((next.getTime() - first.getTime()) / 86_400_000);
  const cells: DayCell[] = Array.from({ length: lead }, () => null);
  for (let i = 0; i < days; i++) {
    const d = addDays(first, i);
    const dow = getDay(d);
    cells.push({ date: format(d, "yyyy-MM-dd"), day: i + 1, weekend: dow === 5 || dow === 6 });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** 0 to 4: a day's spending against the busiest day of the month, so the colours always use the whole scale. */
export function calendarHeat(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((value / max) * 4))) as 1 | 2 | 3 | 4;
}

export function monthSummary(flow: { bucket: string; income: number; expense: number }[]) {
  const income = sumMoney(flow.map((f) => f.income));
  const expense = sumMoney(flow.map((f) => f.expense));
  const spent = flow.filter((f) => f.expense > 0).sort((a, b) => b.expense - a.expense);
  return {
    income,
    expense,
    net: subMoney(income, expense),
    spendDays: spent.length,
    topDays: spent.slice(0, 3).map((f) => ({ date: f.bucket, value: f.expense })),
    maxExpense: spent[0]?.expense ?? 0,
  };
}
