import "server-only";
import { addDays, addMonths, addWeeks, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { cashflow, categoryTotals, transactionCount } from "./aggregates";
import { loadLedger } from "./ledger";
import { daysInclusive, type DateRange } from "@/lib/dates";
import { fromPaisa, toPaisa } from "@/lib/money";

export type Bucket = "day" | "week" | "month";

export const pickBucket = ({ from, to }: DateRange): Bucket => {
  const days = daysInclusive(from, to);
  return days <= 35 ? "day" : days <= 130 ? "week" : "month";
};

export type CashflowPoint = { bucket: string; income: number; expense: number };

const iso = (d: Date) => format(d, "yyyy-MM-dd");

/** Every bucket start between from..to, so charts show empty periods as zero instead of gaps. */
function bucketStarts({ from, to }: DateRange, bucket: Bucket): string[] {
  const end = parseISO(to);
  const out: string[] = [];
  let cur =
    bucket === "day" ? parseISO(from) : bucket === "week" ? startOfWeek(parseISO(from), { weekStartsOn: 1 }) : startOfMonth(parseISO(from));
  while (cur <= end) {
    out.push(iso(cur));
    cur = bucket === "day" ? addDays(cur, 1) : bucket === "week" ? addWeeks(cur, 1) : addMonths(cur, 1);
  }
  return out;
}

export async function getCashflow(range: DateRange, bucket: Bucket, accountId?: string): Promise<CashflowPoint[]> {
  const { txs } = await loadLedger();
  const data = cashflow(txs, { from: range.from, to: range.to, bucket, accountId });
  const byBucket = new Map(data.map((r) => [r.bucket, r]));
  return bucketStarts(range, bucket).map((b) => {
    const r = byBucket.get(b);
    return { bucket: b, income: (r?.income ?? 0) / 100, expense: (r?.expense ?? 0) / 100 };
  });
}

export const sumCashflow = (points: CashflowPoint[]) => ({
  income: fromPaisa(points.reduce((a, p) => a + toPaisa(p.income), 0)),
  expense: fromPaisa(points.reduce((a, p) => a + toPaisa(p.expense), 0)),
});

export type CategoryTotal = { categoryId: string | null; total: number; count: number };

export async function getCategoryTotals(
  range: DateRange,
  kind: "income" | "expense" = "expense",
  accountId?: string,
): Promise<CategoryTotal[]> {
  const { txs } = await loadLedger();
  return categoryTotals(txs, { from: range.from, to: range.to, kind, accountId }).map((r) => ({ categoryId: r.categoryId, total: r.total / 100, count: r.count }));
}

export async function getTransactionCount(range: DateRange, kind: "income" | "expense" = "expense", accountId?: string): Promise<number> {
  const { txs } = await loadLedger();
  return transactionCount(txs, { from: range.from, to: range.to, kind, accountId });
}
