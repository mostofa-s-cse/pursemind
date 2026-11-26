import "server-only";
import { getBudgetUsage } from "./budgets";
import { listGoals } from "./goals";
import { billDueRow, todoDueRow, todoDueWindow } from "./notification-rows";
import { listRecurring } from "./recurring";
import { requireUser } from "./session";
import { daysInclusive, today } from "@/lib/dates";
import type { Insert } from "@/types/domain";

type Row = Insert<"notifications">;

/**
 * Turns current state into notifications. Titles are i18n keys and bodies are JSON params,
 * so they render in whichever language the user is reading. dedupe_key makes this idempotent.
 */
export async function syncNotifications() {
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

  if (rows.length) {
    await supabase.from("notifications").upsert(rows, { onConflict: "user_id,dedupe_key", ignoreDuplicates: true });
  }
}
