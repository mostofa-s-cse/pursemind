import { fromPaisa, toPaisa } from "@/lib/money";
import type { SummaryKind } from "./period";

export type CatTotal = { id: string | null; name: string; nameBn: string | null; total: number };
export type GoalPace = { name: string; perMonth: number | null };

export type SummaryInput = {
  kind: SummaryKind;
  income: number;
  expense: number;
  prevIncome: number;
  prevExpense: number;
  categories: CatTotal[];
  prevCategories: CatTotal[];
  goals: GoalPace[];
};

export type Top = { name: string; nameBn: string | null; total: number; share: number };
export type Riser = { name: string; nameBn: string | null; total: number; prevTotal: number; delta: number; percent: number };
export type TipKey = "overspent" | "riser" | "concentrated" | "saveMore" | "goal" | "good";
/** A tip is a key plus numbers; the words come from the translations, so it reads in either language. */
export type Tip = { key: TipKey; name?: string; nameBn?: string | null; percent?: number; amounts: number[] };

export type Summary = {
  kind: SummaryKind;
  hasData: boolean;
  income: number;
  expense: number;
  net: number;
  savingsRate: number | null;
  expenseChangePct: number | null;
  top: Top[];
  risers: Riser[];
  tips: Tip[];
};

/** A category counts as "up" at +30% and at least this much money, so a ৳50 to ৳80 move is not a warning. */
export const RISER_MIN_PERCENT = 30;
export const RISER_MIN_DELTA = { week: 300, month: 1000 } as const;
/** Spending this share of the total or more in one category is worth a mention. */
export const CONCENTRATION_PERCENT = 40;
export const SAVINGS_TARGET_PERCENT = 20;
const MAX_TIPS = 4;

/** All figures come from the user's own rows by plain arithmetic: no model is involved, so nothing here can be invented. */
export function summarize(input: SummaryInput): Summary {
  const incomeP = toPaisa(input.income);
  const expenseP = toPaisa(input.expense);
  const prevExpenseP = toPaisa(input.prevExpense);
  const netP = incomeP - expenseP;
  const savingsRate = incomeP > 0 ? (netP / incomeP) * 100 : null;
  const expenseChangePct = prevExpenseP > 0 ? ((expenseP - prevExpenseP) / prevExpenseP) * 100 : null;

  const sorted = [...input.categories].filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  const top: Top[] = sorted.slice(0, 3).map((c) => ({ name: c.name, nameBn: c.nameBn, total: c.total, share: expenseP > 0 ? (toPaisa(c.total) / expenseP) * 100 : 0 }));

  const prev = new Map(input.prevCategories.map((c) => [c.id, toPaisa(c.total)]));
  const minDelta = toPaisa(RISER_MIN_DELTA[input.kind]);
  const risers: Riser[] = sorted
    .map((c) => {
      const before = prev.get(c.id) ?? 0;
      const delta = toPaisa(c.total) - before;
      return { c, before, delta, percent: before > 0 ? (delta / before) * 100 : 0 };
    })
    .filter((r) => r.before > 0 && r.percent >= RISER_MIN_PERCENT && r.delta >= minDelta)
    .sort((a, b) => b.delta - a.delta)
    .slice(0, 3)
    .map((r) => ({ name: r.c.name, nameBn: r.c.nameBn, total: r.c.total, prevTotal: fromPaisa(r.before), delta: fromPaisa(r.delta), percent: r.percent }));

  const tips: Tip[] = [];
  if (netP < 0) tips.push({ key: "overspent", amounts: [fromPaisa(-netP)] });
  if (risers[0]) tips.push({ key: "riser", name: risers[0].name, nameBn: risers[0].nameBn, percent: risers[0].percent, amounts: [risers[0].delta] });
  if (top[0] && top[0].share >= CONCENTRATION_PERCENT && top[0].name !== risers[0]?.name) {
    tips.push({ key: "concentrated", name: top[0].name, nameBn: top[0].nameBn, percent: top[0].share, amounts: [top[0].total] });
  }
  if (incomeP > 0 && savingsRate !== null && savingsRate >= 0 && savingsRate < SAVINGS_TARGET_PERCENT) {
    const target = Math.round((incomeP * SAVINGS_TARGET_PERCENT) / 100);
    tips.push({ key: "saveMore", percent: SAVINGS_TARGET_PERCENT, amounts: [fromPaisa(target - netP), fromPaisa(target)] });
  }
  const goal = input.goals.find((g) => g.perMonth !== null && g.perMonth > 0);
  if (goal) tips.push({ key: "goal", name: goal.name, amounts: [goal.perMonth as number] });
  if (tips.length === 0 && netP > 0) tips.push({ key: "good", percent: savingsRate ?? undefined, amounts: [fromPaisa(netP)] });

  return {
    kind: input.kind,
    hasData: incomeP > 0 || expenseP > 0,
    income: input.income,
    expense: input.expense,
    net: fromPaisa(netP),
    savingsRate,
    expenseChangePct,
    top,
    risers,
    tips: tips.slice(0, MAX_TIPS),
  };
}
