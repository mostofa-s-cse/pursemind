import "server-only";
import { requireUser } from "./session";
import { daysInclusive, today } from "@/lib/dates";
import { percentOf, subMoney } from "@/lib/money";
import type { SavingsGoal } from "@/types/domain";

export type GoalProgress = SavingsGoal & {
  percent: number;
  remaining: number;
  daysLeft: number | null;
  perDay: number | null;
  perMonth: number | null;
};

export function withProgress(g: SavingsGoal): GoalProgress {
  const remaining = Math.max(subMoney(g.target_amount, g.current_amount), 0);
  const daysLeft = g.target_date ? Math.max(daysInclusive(today(), g.target_date) - 1, 0) : null;
  const perDay = daysLeft && daysLeft > 0 && remaining > 0 ? Math.ceil((remaining / daysLeft) * 100) / 100 : null;
  const perMonth = perDay ? Math.ceil(((remaining / daysLeft!) * 30) * 100) / 100 : null;
  return { ...g, percent: Math.min(percentOf(g.current_amount, g.target_amount), 100), remaining, daysLeft, perDay, perMonth };
}

export async function listGoals(): Promise<GoalProgress[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("savings_goals")
    .select("*")
    .order("is_completed", { ascending: true })
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(withProgress);
}
