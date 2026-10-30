import "server-only";
import { listAccounts } from "./accounts";
import { getBudgetUsage } from "./budgets";
import { getDebtSummary } from "./debts";
import { listGoals } from "./goals";
import { getCashflow, getCategoryTotals, pickBucket, sumCashflow } from "./reports";
import { recentTransactions } from "./transactions";
import { monthEnd, monthStart, shiftMonth, today, type DateRange } from "@/lib/dates";
import { fromPaisa, percentOf, subMoney, sumMoney, toPaisa } from "@/lib/money";

/** How many recent transactions and savings goals the dashboard lists before "View all". */
const DASHBOARD_LIST_SIZE = 5;

export type HealthFactor = { key: "savings" | "budget" | "cushion"; score: number; max: number; detail: number | null };

export async function getDashboard(range: DateRange) {
  const now = today();
  const bucket = pickBucket(range);
  const trendRange: DateRange = { from: monthStart(shiftMonth(now, -5)), to: monthEnd(now) };
  const threeMonths: DateRange = { from: monthStart(shiftMonth(now, -3)), to: monthEnd(shiftMonth(now, -1)) };

  const [accounts, flow, expenseByCategory, trend, budgets, goals, recent, prior, debts] = await Promise.all([
    listAccounts(),
    getCashflow(range, bucket),
    getCategoryTotals(range, "expense"),
    getCashflow(trendRange, "month"),
    getBudgetUsage(),
    listGoals(),
    recentTransactions(DASHBOARD_LIST_SIZE),
    getCashflow(threeMonths, "month"),
    getDebtSummary(),
  ]);

  const totals = sumCashflow(flow);
  const byType = (type: string) => sumMoney(accounts.filter((a) => a.type === type).map((a) => a.current_balance));
  const totalBalance = sumMoney(accounts.map((a) => a.current_balance));
  const savingsAccounts = byType("savings");
  const goalsSaved = sumMoney(goals.map((g) => g.current_amount));

  const budgetTotal = sumMoney(budgets.map((b) => b.budget.amount));
  const budgetSpent = sumMoney(budgets.map((b) => b.spent));

  // Financial health: transparent 0-100 score from three factors.
  const savingsRate = totals.income > 0 ? (totals.income - totals.expense) / totals.income : null;
  const exceeded = budgets.filter((b) => b.status === "exceeded").length;
  const avgMonthlyExpense = prior.length ? sumMoney(prior.map((p) => p.expense)) / prior.length : 0;
  const cushionMonths = avgMonthlyExpense > 0 ? totalBalance / avgMonthlyExpense : null;

  const factors: HealthFactor[] = [
    {
      key: "savings",
      max: 40,
      detail: savingsRate,
      score: savingsRate === null ? 0 : Math.round(Math.max(0, Math.min(savingsRate / 0.2, 1)) * 40),
    },
    {
      key: "budget",
      max: 30,
      detail: budgets.length ? percentOf(budgets.length - exceeded, budgets.length) : null,
      score: budgets.length ? Math.round(((budgets.length - exceeded) / budgets.length) * 30) : 15,
    },
    {
      key: "cushion",
      max: 30,
      detail: cushionMonths,
      score: cushionMonths === null ? 15 : Math.round(Math.max(0, Math.min(cushionMonths / 3, 1)) * 30),
    },
  ];
  const healthScore = factors.reduce((a, f) => a + f.score, 0);

  return {
    range,
    bucket,
    accounts,
    totalBalance,
    bankBalance: byType("bank"),
    walletBalance: byType("mobile_wallet"),
    cashBalance: byType("cash"),
    savingsAccountsBalance: savingsAccounts,
    totalSavings: fromPaisa(toPaisa(savingsAccounts) + toPaisa(goalsSaved)),
    income: totals.income,
    expense: totals.expense,
    net: subMoney(totals.income, totals.expense),
    flow,
    expenseByCategory,
    trend,
    budgets,
    budgetTotal,
    budgetSpent,
    budgetRemaining: subMoney(budgetTotal, budgetSpent),
    // Newest unfinished goals first; the rest are behind "View all".
    goals: goals
      .filter((g) => !g.is_completed)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, DASHBOARD_LIST_SIZE),
    recent,
    debts,
    healthScore,
    factors,
  };
}
