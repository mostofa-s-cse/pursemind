import "server-only";
import { addDays, addMonths, addWeeks, format, parseISO, startOfMonth, startOfWeek } from "date-fns";
import { requireUser } from "./session";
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
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("cashflow", {
    p_from: range.from,
    p_to: range.to,
    p_bucket: bucket,
    p_account: accountId,
  });
  if (error) throw error;
  const byBucket = new Map((data ?? []).map((r) => [r.bucket, r]));
  return bucketStarts(range, bucket).map((b) => {
    const r = byBucket.get(b);
    return { bucket: b, income: Number(r?.income ?? 0), expense: Number(r?.expense ?? 0) };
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
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("category_totals", {
    p_from: range.from,
    p_to: range.to,
    p_kind: kind,
    p_account: accountId,
  });
  if (error) throw error;
  return (data ?? []).map((r) => ({ categoryId: r.category_id, total: Number(r.total), count: Number(r.tx_count) }));
}
