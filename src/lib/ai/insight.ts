import "server-only";
import { askClaude, AiError, currentModel, FINANCE_SYSTEM } from "@/lib/ai/claude";
import { buildFinancialContext, hasEnoughData } from "@/lib/ai/context";
import { requireUser } from "@/lib/data/session";
import type { AI_KINDS } from "@/lib/jobs/schemas";

export type InsightKind = (typeof AI_KINDS)[number];

const TASKS = {
  monthly_analysis: `Write a monthly expense analysis.
## Where the money went - the biggest categories and what changed versus the same period last month (use changePercent).
## Income vs expenses - compare this month to date with last month and say whether the user is saving or overspending.
## Possible unnecessary spending - point at specific categories that look discretionary or are growing fast, framed as questions to check, not accusations.
## One thing to do this week.`,
  savings_tips: `Give personalised savings and budget recommendations.
## Savings opportunities - 3 concrete cuts with an estimated monthly saving each, derived only from the data.
## Budget suggestions - suggest realistic monthly limits for the categories without a budget, or adjust ones that are repeatedly exceeded.
## Goals - for each savings goal say whether the pace is on track using needPerMonth, and show what saving a steady monthly amount would add up to over 12 months.`,
  forecast: `Forecast the rest of this month and the coming months.
## This month - use projection.expectedMonthEndExpense and expectedMonthEndNet; say if the user is likely to exceed the budget and by how much (expectedOverBudgetBy).
## Upcoming known costs - list recurring items due soon and any debts falling due.
## Next 3 months - use the sixMonthHistory trend to describe the likely direction (state clearly that this is an estimate from past months).`,
} as const;

export type Insight = { id: string; createdAt: string; content: string; kind: InsightKind };

/**
 * Builds the user's financial context, asks Claude, stores and returns the insight. Runs as the current user
 * (RLS applies), whether that is a web request or the background worker. Throws AiError for expected failures.
 */
export async function generateInsight(kind: InsightKind, locale: "en" | "bn"): Promise<Insight> {
  const { supabase, user } = await requireUser();
  const ctx = await buildFinancialContext();
  if (!hasEnoughData(ctx)) throw new AiError("not_enough_data");

  const content = await askClaude({
    system: FINANCE_SYSTEM(locale),
    maxTokens: 3000,
    messages: [{ role: "user", content: `<financial_data>\n${JSON.stringify(ctx)}\n</financial_data>\n\nTask:\n${TASKS[kind]}` }],
  });

  const { data, error } = await supabase
    .from("financial_insights")
    .insert({ user_id: user.id, kind, period_start: ctx.month.start, period_end: ctx.month.end, locale, content, model: await currentModel() })
    .select("id, created_at")
    .single();
  if (error || !data) throw new AiError("upstream", "could not save insight");
  return { id: data.id, createdAt: data.created_at, content, kind };
}
