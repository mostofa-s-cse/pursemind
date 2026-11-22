import "server-only";
import { listAccounts } from "./accounts";
import { getBudgetUsage } from "./budgets";
import { getDebtSummary, listUpcomingDebts } from "./debts";
import { listRecurring } from "./recurring";
import { loadLedger } from "./ledger";
import { balanceSeries } from "./aggregates";
import { allocation, avgDaily, categoryDeltas, heatmapWeeks, paceChange, paceSeries, pctChange, priorRange, projectMonthEnd, savingsRate as savingsRatePct, setupSteps, topSpendDay } from "./dashboard-insights";
import { planRecurring } from "@/lib/recurring/plan";
import { listGoals } from "./goals";
import { getCashflow, getCategoryTotals, pickBucket, sumCashflow } from "./reports";
import { recentTransactions } from "./transactions";
import { daysInclusive, monthEnd, monthStart, shiftDay, shiftMonth, today, type DateRange } from "@/lib/dates";
import { fromPaisa, percentOf, subMoney, sumMoney, toPaisa } from "@/lib/money";

/** How many recent transactions and savings goals the dashboard lists before "View all". */
const DASHBOARD_LIST_SIZE = 5;

export type HealthFactor = { key: "savings" | "budget" | "cushion"; score: number; max: number; detail: number | null };

/** The parts of the page that are nice to have: if one fails the dashboard still renders without it (and the error is logged). */
async function soft<T>(promise: Promise<T>, fallback: T, what: string): Promise<T> {
  try {
    return await promise;
  } catch (e) {
    console.error(`[dashboard] ${what} unavailable:`, e instanceof Error ? e.message : e);
    return fallback;
  }
}

export async function getDashboard(range: DateRange) {
  const now = today();
  const bucket = pickBucket(range);
  const trendRange: DateRange = { from: monthStart(shiftMonth(now, -5)), to: monthEnd(now) };
  const threeMonths: DateRange = { from: monthStart(shiftMonth(now, -3)), to: monthEnd(shiftMonth(now, -1)) };

  const HEAT_WEEKS = 13;
  const heatRange: DateRange = { from: shiftDay(now, -(HEAT_WEEKS * 7 + 6)), to: now };
  const UPCOMING_DAYS = 14;
  // The pace chart compares the period with the one before it, day by day: only worth drawing for periods up to about two months.
  const prior = priorRange(range);
  const paceOn = daysInclusive(range.from, range.to) <= 62;
  const dailyFrom = paceOn && prior.from < heatRange.from ? prior.from : heatRange.from;

  const [accounts, flow, expenseByCategory, trend, budgets, goals, recent, lastThree, debts, priorFlow, dailyFlow, ledger, allRules, dueDebts, priorCategories] = await Promise.all([
    listAccounts(),
    getCashflow(range, bucket),
    getCategoryTotals(range, "expense"),
    getCashflow(trendRange, "month"),
    getBudgetUsage(),
    listGoals(),
    recentTransactions(DASHBOARD_LIST_SIZE),
    getCashflow(threeMonths, "month"),
    getDebtSummary(),
    soft(getCashflow(prior, "month"), [], "previous period"),
    soft(getCashflow({ from: dailyFrom, to: now }, "day"), [], "daily spending"),
    loadLedger(),
    soft(listRecurring({ activeOnly: true }), [], "recurring rules"),
    soft(listUpcomingDebts(shiftDay(now, UPCOMING_DAYS)), [], "upcoming debts"),
    soft(getCategoryTotals(prior, "expense"), [], "previous categories"),
  ]);
  const rules = allRules.filter((r) => r.next_run_date >= now && r.next_run_date <= shiftDay(now, UPCOMING_DAYS));

  const totals = sumCashflow(flow);
  const priorTotals = sumCashflow(priorFlow);
  const dailySpend = new Map(dailyFlow.map((p) => [p.bucket, p.expense]));
  const daysShown = Math.max(1, daysInclusive(range.from, range.to < now ? range.to : now));
  const spendInRange = new Map(dailyFlow.filter((p) => p.bucket >= range.from && p.bucket <= range.to).map((p) => [p.bucket, p.expense]));
  const totalBalanceNow = sumMoney(accounts.map((a) => a.current_balance));
  const dailyAll = new Map(dailyFlow.map((p) => [p.bucket, p.expense]));
  const pace = paceOn ? paceSeries({ current: dailyAll, previous: dailyAll, range, prior, today: now }) : null;

  // Month-end estimate: what is there, plus scheduled recurring income, minus scheduled bills, minus the usual daily spending (last 30 days).
  const monthEndDate = monthEnd(now);
  const daysLeft = Math.max(0, daysInclusive(now, monthEndDate) - 1);
  const last30 = dailyFlow.filter((p) => p.bucket > shiftDay(now, -30) && p.bucket <= now).reduce((s, p) => s + p.expense, 0);
  let scheduledIn = 0;
  let scheduledOut = 0;
  for (const r of allRules) {
    const due = planRecurring(r, monthEndDate).dates.filter((d) => d >= now).length;
    if (r.type === "income") scheduledIn += due * r.amount;
    else scheduledOut += due * r.amount;
  }
  const avgDailySpend30 = last30 / 30;
  const projected = projectMonthEnd({ balance: totalBalanceNow, scheduledIn, scheduledOut, avgDailySpend: avgDailySpend30, daysLeft });
  const balance30 = balanceSeries(ledger.accountsP, ledger.txs, 30, now).map((p) => ({ day: p.day, value: p.balance / 100 }));
  const byType = (type: string) => sumMoney(accounts.filter((a) => a.type === type).map((a) => a.current_balance));
  const totalBalance = sumMoney(accounts.map((a) => a.current_balance));
  const savingsAccounts = byType("savings");
  const goalsSaved = sumMoney(goals.map((g) => g.current_amount));
  // Savings accounts over the last 30 days, plus what sits in goals (goal money has no dated history, so it is a constant).
  const savingsIds = new Set(accounts.filter((a) => a.type === "savings").map((a) => a.id));
  const savings30 = balanceSeries(ledger.accountsP.filter((a) => savingsIds.has(a.id)), ledger.txs, 30, now).map((p) => ({ day: p.day, value: p.balance / 100 + goalsSaved }));

  const budgetTotal = sumMoney(budgets.map((b) => b.budget.amount));
  const budgetSpent = sumMoney(budgets.map((b) => b.spent));

  // Financial health: transparent 0-100 score from three factors.
  const savingsRate = totals.income > 0 ? (totals.income - totals.expense) / totals.income : null;
  const exceeded = budgets.filter((b) => b.status === "exceeded").length;
  const avgMonthlyExpense = lastThree.length ? sumMoney(lastThree.map((p) => p.expense)) / lastThree.length : 0;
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
    // Against the period of the same length right before; null when that one had nothing to compare with.
    compare: {
      income: pctChange(totals.income, priorTotals.income),
      expense: pctChange(totals.expense, priorTotals.expense),
      net: pctChange(subMoney(totals.income, totals.expense), subMoney(priorTotals.income, priorTotals.expense)),
    },
    insights: {
      savingsRate: savingsRatePct(totals.income, totals.expense),
      avgDailySpend: avgDaily(totals.expense, daysShown),
      topDay: topSpendDay(spendInRange),
    },
    balance30,
    savings30,
    pace: pace ? { series: pace, change: paceChange(pace) } : null,
    categoryDeltas: categoryDeltas(expenseByCategory, priorCategories),
    forecast: { projected: Math.round(projected), daysLeft, scheduledIn, scheduledOut, avgDailySpend: avgDailySpend30 },
    netWorth: subMoney(sumMoney([totalBalance, debts.owedToMe.amount]), debts.iOwe.amount),
    setup: setupSteps({ transactions: ledger.txs.length > 0, budget: budgets.length > 0, goal: goals.length > 0, recurring: allRules.length > 0 }),
    heatmap: heatmapWeeks(dailySpend, now, HEAT_WEEKS),
    allocation: allocation([
      { key: "bank" as const, value: byType("bank") },
      { key: "mobile_wallet" as const, value: byType("mobile_wallet") },
      { key: "cash" as const, value: byType("cash") },
      { key: "savings" as const, value: savingsAccounts },
    ]),
    upcoming: [
      ...rules.map((r) => ({ kind: "bill" as const, id: `r-${r.id}`, title: r.description, date: r.next_run_date, amount: r.amount, direction: r.type === "income" ? ("in" as const) : ("out" as const) })),
      ...dueDebts.map((d) => ({ kind: "debt" as const, id: `d-${d.id}`, title: d.person, date: d.dueDate, amount: d.remaining, direction: d.direction === "lent" ? ("in" as const) : ("out" as const) })),
    ]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5),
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
