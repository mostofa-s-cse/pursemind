import "server-only";
import { getBudgetUsage } from "./budgets";
import { listGoals } from "./goals";
import { billDueRow, todoDueRow, todoDueWindow } from "./notification-rows";
import { listRecurring } from "./recurring";
import { getProfile, requireUser } from "./session";
import { daysInclusive, today } from "@/lib/dates";
import { getSummary } from "./summary";
import { getAiKey } from "@/lib/ai/key";
import { env } from "@/lib/env";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { getSettings } from "@/lib/settings";
import { lastCompletedPeriod, type SummaryKind } from "@/lib/summary/period";
import type { Insert } from "@/types/domain";

type Row = Insert<"notifications">;

/**
 * Turns current state into notifications. Titles are i18n keys and bodies are JSON params,
 * so they render in whichever language the user is reading. dedupe_key makes this idempotent.
 */
export async function syncNotifications(locale?: "en" | "bn") {
  const { supabase, user } = await requireUser();
  const now = today();
  const rows: Row[] = [];

  const window = todoDueWindow(now);
  const [usage, goals, rules, { data: debts }, { data: todos }] = await Promise.all([
    getBudgetUsage(),
    listGoals(),
    listRecurring({ activeOnly: true }),
    supabase.from("debts").select("id,person_name,direction,due_date").eq("is_settled", false).not("due_date", "is", null),
    supabase.from("todos").select("id,title,due_date").eq("done", false).gte("due_date", window.from).lte("due_date", window.to),
  ]);

  for (const u of usage) {
    if (u.status === "ok") continue;
    rows.push({
      user_id: user.id,
      type: u.status === "exceeded" ? "budget_exceeded" : "budget_warning",
      title: u.status === "exceeded" ? "notifications.budgetExceeded" : "notifications.budgetWarning",
      body: JSON.stringify({ name: u.category?.name, nameBn: u.category?.name_bn, percent: Math.round(u.percent) }),
      link: "/budgets",
      dedupe_key: `budget:${u.budget.id}:${u.status}`,
    });
  }

  for (const r of rules ?? []) {
    const days = daysInclusive(now, r.next_run_date) - 1;
    if (days >= 0 && days <= r.remind_days_before) {
      rows.push(billDueRow(user.id, r));
    }
  }

  for (const d of debts ?? []) {
    if (!d.due_date) continue;
    if (daysInclusive(now, d.due_date) - 1 <= 3) {
      rows.push({
        user_id: user.id,
        type: "debt_due",
        title: d.direction === "lent" ? "notifications.debtDueLent" : "notifications.debtDueBorrowed",
        body: JSON.stringify({ name: d.person_name, date: d.due_date }),
        link: "/debts",
        dedupe_key: `debt:${d.id}:${d.due_date}`,
      });
    }
  }

  for (const td of todos ?? []) {
    if (td.due_date) rows.push(todoDueRow(user.id, { id: td.id, title: td.title, due_date: td.due_date }));
  }

  for (const g of goals.filter((g) => g.is_completed)) {
    rows.push({
      user_id: user.id,
      type: "goal_reached",
      title: "notifications.goalReached",
      body: JSON.stringify({ name: g.name }),
      link: "/goals",
      dedupe_key: `goal:${g.id}`,
    });
  }

  const summaries = await summaryWork(user.id, now);
  rows.push(...summaries.rows);

  if (rows.length) {
    await supabase.from("notifications").upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
  }

  // The advice is written in the background; a failure here must never stop the other alerts above.
  if (summaries.advise.length) {
    const language = locale ?? ((await getProfile())?.locale === "bn" ? "bn" : "en");
    for (const a of summaries.advise) {
      await enqueueJob("ai.insight", { kind: a.kind, locale: language }, { dedupeKey: `aisum:${user.id}:${a.kind}:${a.from}` }).catch(() => undefined);
    }
  }
}

/**
 * For each finished week and month: a "your summary is ready" notification (once per period, only when the period had
 * transactions) and, when the assistant is switched on, a background job that writes its advice. The summary itself is
 * worked out when the user opens it, so no figures are stored here (notification bodies are plain text). Existing
 * notifications and advice are checked first, so a period that is already done costs two cheap queries.
 */
async function summaryWork(userId: string, now: string): Promise<{ rows: Row[]; advise: { kind: "weekly_summary" | "monthly_summary"; from: string }[] }> {
  const { supabase } = await requireUser();
  const periods = (["week", "month"] as SummaryKind[]).map((kind) => lastCompletedPeriod(kind, now));
  const adviceKind = (k: SummaryKind) => (k === "week" ? ("weekly_summary" as const) : ("monthly_summary" as const));
  const [{ data: notified }, { data: advised }] = await Promise.all([
    supabase.from("notifications").select("dedupe_key").in("dedupe_key", periods.map((p) => `summary:${p.kind}:${p.from}`)),
    supabase.from("financial_insights").select("kind, period_start").in("kind", ["weekly_summary", "monthly_summary"]).in("period_start", periods.map((p) => p.from)),
  ]);
  const haveNote = new Set((notified ?? []).map((r) => r.dedupe_key));
  const haveAdvice = new Set((advised ?? []).map((r) => `${r.kind}:${r.period_start}`));
  const aiOn = await assistantOn();

  const rows: Row[] = [];
  const advise: { kind: "weekly_summary" | "monthly_summary"; from: string }[] = [];
  for (const p of periods) {
    const needNote = !haveNote.has(`summary:${p.kind}:${p.from}`);
    const needAdvice = aiOn && !haveAdvice.has(`${adviceKind(p.kind)}:${p.from}`);
    if (!needNote && !needAdvice) continue;
    const { summary } = await getSummary(p.kind);
    if (!summary.hasData) continue;
    if (needNote) {
      rows.push({
        user_id: userId,
        type: "summary",
        title: p.kind === "week" ? "notifications.summaryWeek" : "notifications.summaryMonth",
        body: JSON.stringify({ from: p.from, to: p.to }),
        link: p.kind === "week" ? "/ai#summary" : "/ai?summary=month#summary",
        dedupe_key: `summary:${p.kind}:${p.from}`,
      });
    }
    if (needAdvice) advise.push({ kind: adviceKind(p.kind), from: p.from });
  }
  return { rows, advise };
}

/** Whether the assistant can write advice: switched on by the admin and a key is set (or the local stub is on). */
async function assistantOn(): Promise<boolean> {
  if (!(await getSettings()).features.ai) return false;
  if (env().AI_STUB) return true;
  const { supabase } = await requireUser();
  return !!(await getAiKey(supabase));
}
