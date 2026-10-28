import "server-only";
import { listAccounts } from "@/lib/data/accounts";
import { getBudgetUsage } from "@/lib/data/budgets";
import { listCategories } from "@/lib/data/categories";
import { listGoals } from "@/lib/data/goals";
import { getCashflow, getCategoryTotals, sumCashflow } from "@/lib/data/reports";
import { requireUser } from "@/lib/data/session";
import { daysInclusive, monthEnd, monthStart, shiftDay, shiftMonth, today } from "@/lib/dates";
import { fromPaisa, percentOf, subMoney, toPaisa } from "@/lib/money";

/**
 * Everything the model is allowed to know, computed from the user's own rows.
 * Projections are calculated here so the model never has to do arithmetic on partial data.
 */
export async function buildFinancialContext() {
  const now = today();
  const start = monthStart(now);
  const end = monthEnd(now);
  const prevStart = monthStart(shiftMonth(now, -1));
  const prevEnd = monthEnd(shiftMonth(now, -1));
  const daysInMonth = daysInclusive(start, end);
  const daysElapsed = daysInclusive(start, now);
  // Same slice of last month so "30% more than last month" compares like with like.
  const prevSameDay = shiftDay(prevStart, Math.min(daysElapsed, daysInclusive(prevStart, prevEnd)) - 1);

  const { supabase } = await requireUser();
  const [accounts, categories, budgets, goals, thisCats, prevCatsFull, prevCatsToDate, trend, thisFlow, prevFlow, { data: recurring }, { data: debts }] =
    await Promise.all([
      listAccounts(),
      listCategories(),
      getBudgetUsage(start),
      listGoals(),
      getCategoryTotals({ from: start, to: now }, "expense"),
      getCategoryTotals({ from: prevStart, to: prevEnd }, "expense"),
      getCategoryTotals({ from: prevStart, to: prevSameDay }, "expense"),
      getCashflow({ from: monthStart(shiftMonth(now, -5)), to: end }, "month"),
      getCashflow({ from: start, to: now }, "month"),
      getCashflow({ from: prevStart, to: prevEnd }, "month"),
      supabase.from("recurring_transactions").select("description,type,amount,frequency,next_run_date").eq("is_active", true),
      supabase.from("debts").select("person_name,direction,principal,paid_amount,due_date").eq("is_settled", false),
    ]);

  const name = new Map(categories.map((c) => [c.id, c.name]));
  const catName = (id: string | null) => (id ? name.get(id) ?? "Unknown" : "Uncategorized");

  const month = sumCashflow(thisFlow);
  const prev = sumCashflow(prevFlow);
  const spentToDate = month.expense;
  const projectedExpense = fromPaisa(Math.round((toPaisa(spentToDate) / Math.max(daysElapsed, 1)) * daysInMonth));
  const projectedIncome = month.income > 0 ? month.income : prev.income;

  const prevToDate = new Map(prevCatsToDate.map((c) => [c.categoryId, c.total]));
  const categoryComparison = thisCats.slice(0, 12).map((c) => {
    const before = prevToDate.get(c.categoryId) ?? 0;
    return {
      category: catName(c.categoryId),
      thisMonthToDate: c.total,
      lastMonthSamePeriod: before,
      changePercent: before > 0 ? Math.round(percentOf(subMoney(c.total, before), before)) : null,
    };
  });

  const budgetTotal = budgets.reduce((a, b) => a + toPaisa(b.budget.amount), 0);
  return {
    today: now,
    currency: "BDT",
    month: { start, end, daysElapsed, daysInMonth },
    accounts: accounts.map((a) => ({ name: a.name, type: a.type, balance: Number(a.current_balance) })),
    totals: {
      thisMonthToDate: { income: month.income, expense: month.expense, net: subMoney(month.income, month.expense) },
      lastMonthFull: { income: prev.income, expense: prev.expense, net: subMoney(prev.income, prev.expense) },
    },
    expensesByCategory: categoryComparison,
    lastMonthTopCategories: prevCatsFull.slice(0, 6).map((c) => ({ category: catName(c.categoryId), total: c.total })),
    budgets: budgets.map((b) => ({
      category: b.category?.name ?? "Unknown",
      budget: Number(b.budget.amount),
      spent: b.spent,
      percentUsed: Math.round(b.percent),
    })),
    projection: {
      expectedMonthEndExpense: projectedExpense,
      expectedMonthEndNet: subMoney(projectedIncome, projectedExpense),
      totalBudget: fromPaisa(budgetTotal),
      expectedOverBudgetBy: budgetTotal > 0 && toPaisa(projectedExpense) > budgetTotal ? fromPaisa(toPaisa(projectedExpense) - budgetTotal) : 0,
      averageDailyExpense: fromPaisa(Math.round(toPaisa(spentToDate) / Math.max(daysElapsed, 1))),
    },
    sixMonthHistory: trend.map((t) => ({ month: t.bucket.slice(0, 7), income: t.income, expense: t.expense })),
    savingsGoals: goals.map((g) => ({
      name: g.name,
      target: Number(g.target_amount),
      saved: Number(g.current_amount),
      targetDate: g.target_date,
      needPerMonth: g.perMonth,
    })),
    recurring: (recurring ?? []).map((r) => ({ description: r.description, type: r.type, amount: Number(r.amount), frequency: r.frequency, next: r.next_run_date })),
    openDebts: (debts ?? []).map((d) => ({
      direction: d.direction === "lent" ? "owed to the user" : "owed by the user",
      remaining: subMoney(d.principal, d.paid_amount),
      due: d.due_date,
    })),
  };
}

export const hasEnoughData = (ctx: Awaited<ReturnType<typeof buildFinancialContext>>) =>
  ctx.accounts.length > 0 && (ctx.totals.thisMonthToDate.expense > 0 || ctx.totals.thisMonthToDate.income > 0 || ctx.totals.lastMonthFull.expense > 0);
