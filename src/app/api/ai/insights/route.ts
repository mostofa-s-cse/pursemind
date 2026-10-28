import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { askClaude, FINANCE_SYSTEM, MODEL } from "@/lib/ai/claude";
import { buildFinancialContext, hasEnoughData } from "@/lib/ai/context";
import { aiErrorResponse, guardAi, localeFrom } from "@/lib/ai/guard";

export const runtime = "nodejs";
export const maxDuration = 120;

const body = z.object({ kind: z.enum(["monthly_analysis", "savings_tips", "forecast"]) });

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

export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const guard = await guardAi(request, "ai");
  if (guard.error) return guard.error;
  const { supabase, user } = guard;

  const locale = localeFrom(request.cookies.get("i18next")?.value);
  try {
    const ctx = await buildFinancialContext();
    if (!hasEnoughData(ctx)) return NextResponse.json({ error: "not_enough_data" }, { status: 422 });

    const content = await askClaude({
      system: FINANCE_SYSTEM(locale),
      maxTokens: 3000,
      messages: [
        {
          role: "user",
          content: `<financial_data>\n${JSON.stringify(ctx)}\n</financial_data>\n\nTask:\n${TASKS[parsed.data.kind]}`,
        },
      ],
    });

    const { data } = await supabase
      .from("financial_insights")
      .insert({
        user_id: user.id,
        kind: parsed.data.kind,
        period_start: ctx.month.start,
        period_end: ctx.month.end,
        locale,
        content,
        model: MODEL,
      })
      .select("id, created_at")
      .single();

    return NextResponse.json({ id: data?.id, createdAt: data?.created_at, content, kind: parsed.data.kind });
  } catch (e) {
    return aiErrorResponse(e);
  }
}
