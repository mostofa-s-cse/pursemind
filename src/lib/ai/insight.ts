import "server-only";
import { askAi, AiError, currentModel, FINANCE_SYSTEM } from "@/lib/ai/model";
import { buildFinancialContext, hasEnoughData } from "@/lib/ai/context";
import { requireUser } from "@/lib/data/session";
import { getSummary } from "@/lib/data/summary";
import type { AI_KINDS } from "@/lib/jobs/schemas";

export type InsightKind = (typeof AI_KINDS)[number];

const TASKS: Record<Exclude<InsightKind, "weekly_summary" | "monthly_summary">, string> = {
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
};

export type Insight = { id: string; createdAt: string; content: string; kind: InsightKind };

/**
 * Builds the user's financial context, asks the model, stores and returns the insight. Runs as the current user
 * (RLS applies), whether that is a web request or the background worker. Throws AiError for expected failures.
 */
export async function generateInsight(kind: InsightKind, locale: "en" | "bn"): Promise<Insight> {
  if (kind === "weekly_summary" || kind === "monthly_summary") return generatePeriodAdvice(kind, locale);
  const { supabase, user } = await requireUser();
  const ctx = await buildFinancialContext();
  if (!hasEnoughData(ctx)) throw new AiError("not_enough_data");

  const content = await askAi({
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

const PERIOD_TASK = (period: "week" | "month") => `Write short advice on the ${period} that has just ended, using <financial_data> (the "summary" block holds the figures and the app's own tips).
## What stood out - one or two sentences on the biggest categories and anything that went up.
## One saving to try - one specific cut with the amount it would save, taken from the figures (for example a category's "delta").
## One habit for the coming ${period} - one small, concrete step.
Keep it under 120 words. Use only the numbers given. In "summary.tips", an amount for a "goal" tip is what to set aside per month, not the total still needed; an amount for "riser" is what the user would keep by returning to the earlier level.`;

/**
 * The assistant's advice on the last finished week or month, built from the same figures the summary shows (not from a
 * second reading of the ledger), stored once per period and announced with a notification. If it already exists it is
 * returned as it is, with no model call.
 */
async function generatePeriodAdvice(kind: "weekly_summary" | "monthly_summary", locale: "en" | "bn"): Promise<Insight> {
  const { supabase, user } = await requireUser();
  const period = kind === "weekly_summary" ? "week" : "month";
  const { period: range, summary } = await getSummary(period);
  if (!summary.hasData) throw new AiError("not_enough_data");

  const { data: existing } = await supabase.from("financial_insights").select("id, created_at, content").eq("kind", kind).eq("period_start", range.from).maybeSingle();
  if (existing) return { id: existing.id, createdAt: existing.created_at, content: existing.content, kind };

  const content = await askAi({
    system: FINANCE_SYSTEM(locale),
    maxTokens: 1500,
    effort: "low",
    messages: [{ role: "user", content: `<financial_data>\n${JSON.stringify({ currency: "BDT", period: { kind: period, from: range.from, to: range.to }, summary })}\n</financial_data>\n\nTask:\n${PERIOD_TASK(period)}` }],
  });

  const { data, error } = await supabase
    .from("financial_insights")
    .insert({ user_id: user.id, kind, period_start: range.from, period_end: range.to, locale, content, model: await currentModel() })
    .select("id, created_at")
    .single();
  if (error || !data) {
    // Two jobs for the same period: the other one won, so return its text.
    const { data: won } = await supabase.from("financial_insights").select("id, created_at, content").eq("kind", kind).eq("period_start", range.from).maybeSingle();
    if (won) return { id: won.id, createdAt: won.created_at, content: won.content, kind };
    throw new AiError("upstream", "could not save advice");
  }
  await supabase.from("notifications").upsert(
    {
      user_id: user.id,
      type: "ai_summary",
      title: period === "week" ? "notifications.aiSummaryWeek" : "notifications.aiSummaryMonth",
      body: JSON.stringify({ from: range.from, to: range.to }),
      link: period === "week" ? "/ai#summary" : "/ai?summary=month#summary",
      dedupe_key: `aisummary:${period}:${range.from}`,
    },
    { onConflict: "user_id,dedupe_key", ignoreDuplicates: true },
  );
  return { id: data.id, createdAt: data.created_at, content, kind };
}
