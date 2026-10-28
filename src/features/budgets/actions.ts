"use server";

import { z } from "zod";

import { idSchema, monthStartSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { budgetSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveBudget(input: unknown): Promise<ActionResult> {
  const parsed = budgetSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  const { error } = await supabase.from("budgets").upsert(
    { user_id: user.id, category_id: v.categoryId, month: v.month, amount: v.amount },
    { onConflict: "user_id,category_id,month" },
  );
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteBudget(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("budgets").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

/** Copy every budget from one month into another without overwriting existing ones. */
export async function copyBudgets(rawFrom: unknown, rawTo: unknown): Promise<ActionResult<{ copied: number }>> {
  const months = z.object({ from: monthStartSchema, to: monthStartSchema }).safeParse({ from: rawFrom, to: rawTo });
  if (!months.success) return { ok: false, error: "errors.generic" };
  const { from: fromMonth, to: toMonth } = months.data;
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase.from("budgets").select("category_id, amount").eq("month", fromMonth);
  if (error) return { ok: false, error: "errors.generic" };
  if (!data?.length) return { ok: true, data: { copied: 0 } };

  const { error: upErr } = await supabase.from("budgets").upsert(
    data.map((b) => ({ user_id: user.id, category_id: b.category_id, month: toMonth, amount: b.amount })),
    { onConflict: "user_id,category_id,month", ignoreDuplicates: true },
  );
  if (upErr) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true, data: { copied: data.length } };
}
