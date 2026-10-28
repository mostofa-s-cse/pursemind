"use server";

import { idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import { toPaisa } from "@/lib/money";
import type { ActionResult } from "@/types/domain";
import { contributionSchema, goalSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveGoal(rawId: unknown, input: unknown): Promise<ActionResult> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const id = idResult.data;
  const parsed = goalSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  const row = { name: v.name, target_amount: v.targetAmount, target_date: v.targetDate, color: v.color, icon: v.icon };
  const res = id
    ? await supabase.from("savings_goals").update(row).eq("id", id)
    : await supabase.from("savings_goals").insert({ ...row, user_id: user.id });
  if (res.error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteGoal(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("savings_goals").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

/**
 * Goal money is an earmark: it never touches an account balance or the expense totals,
 * so moving money into a goal can't be double-counted as spending.
 */
export async function addContribution(input: unknown): Promise<ActionResult> {
  const parsed = contributionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  const { data: goal } = await supabase.from("savings_goals").select("current_amount").eq("id", v.goalId).maybeSingle();
  if (!goal) return { ok: false, error: "errors.notFound" };
  if (v.kind === "withdraw" && toPaisa(v.amount) > toPaisa(goal.current_amount)) {
    return { ok: false, error: "errors.generic", fieldErrors: { amount: "validation.withdrawTooMuch" } };
  }

  const { error } = await supabase.from("goal_contributions").insert({
    user_id: user.id,
    goal_id: v.goalId,
    kind: v.kind,
    amount: v.amount,
    contribution_date: v.date,
    note: v.note,
  });
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
