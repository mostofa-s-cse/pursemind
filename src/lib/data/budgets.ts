import "server-only";
import { requireUser } from "./session";
import { getCategoryTotals } from "./reports";
import { monthEnd, monthStart } from "@/lib/dates";
import { percentOf, subMoney } from "@/lib/money";
import type { Budget, Category } from "@/types/domain";

export type BudgetStatus = "ok" | "warning" | "exceeded";

export type BudgetUsage = {
  budget: Budget;
  category: Pick<Category, "id" | "name" | "name_bn" | "color" | "icon"> | null;
  spent: number;
  remaining: number;
  percent: number;
  status: BudgetStatus;
};

export const WARNING_THRESHOLD = 80;

export const statusFor = (percent: number): BudgetStatus =>
  percent >= 100 ? "exceeded" : percent >= WARNING_THRESHOLD ? "warning" : "ok";

export async function getBudgetUsage(month: string = monthStart()): Promise<BudgetUsage[]> {
  const { supabase } = await requireUser();
  const start = monthStart(month);
  const [{ data: budgets, error }, totals] = await Promise.all([
    supabase
      .from("budgets")
      .select("*, category:categories!budgets_category_id_user_id_fkey(id,name,name_bn,color,icon)")
      .eq("month", start),
    getCategoryTotals({ from: start, to: monthEnd(start) }, "expense"),
  ]);
  if (error) throw error;

  const spentBy = new Map(totals.map((t) => [t.categoryId, t.total]));
  return (budgets ?? [])
    .map((b) => {
      const { category, ...budget } = b as unknown as Budget & { category: BudgetUsage["category"] };
      const spent = spentBy.get(budget.category_id) ?? 0;
      const percent = percentOf(spent, budget.amount);
      return {
        budget: budget as Budget,
        category,
        spent,
        remaining: subMoney(budget.amount, spent),
        percent,
        status: statusFor(percent),
      };
    })
    .sort((a, b) => b.percent - a.percent);
}
