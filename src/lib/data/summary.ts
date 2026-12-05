import "server-only";
import { today } from "@/lib/dates";
import { summarize, type CatTotal, type Summary } from "@/lib/summary/compute";
import { lastCompletedPeriod, type SummaryKind, type SummaryPeriod } from "@/lib/summary/period";
import { listCategories } from "./categories";
import { listGoals } from "./goals";
import { getCashflow, getCategoryTotals, sumCashflow } from "./reports";

export type PeriodSummary = { period: SummaryPeriod; summary: Summary };

/**
 * The summary of the last completed week or month, worked out from the user's own transactions (no model involved).
 * It can be recomputed at any time, so nothing is stored.
 */
export async function getSummary(kind: SummaryKind): Promise<PeriodSummary> {
  const period = lastCompletedPeriod(kind, today());
  const now = { from: period.from, to: period.to };
  const before = { from: period.prevFrom, to: period.prevTo };
  const [categories, goals, flow, prevFlow, cats, prevCats] = await Promise.all([
    listCategories(),
    listGoals(),
    getCashflow(now, "day"),
    getCashflow(before, "day"),
    getCategoryTotals(now, "expense"),
    getCategoryTotals(before, "expense"),
  ]);
  const byId = new Map(categories.map((c) => [c.id, c]));
  const named = (rows: { categoryId: string | null; total: number }[]): CatTotal[] =>
    rows.map((r) => {
      const c = r.categoryId ? byId.get(r.categoryId) : undefined;
      return { id: r.categoryId, name: c?.name ?? "Uncategorized", nameBn: c?.name_bn ?? null, total: r.total };
    });
  const a = sumCashflow(flow);
  const b = sumCashflow(prevFlow);
  const summary = summarize({
    kind,
    income: a.income,
    expense: a.expense,
    prevIncome: b.income,
    prevExpense: b.expense,
    categories: named(cats),
    prevCategories: named(prevCats),
    goals: goals.filter((g) => !g.is_completed).map((g) => ({ name: g.name, perMonth: g.perMonth })),
  });
  return { period, summary };
}
