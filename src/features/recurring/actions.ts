"use server";

import { z } from "zod";

import { booleanSchema, idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { today } from "@/lib/dates";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { runRecurringForUser } from "@/lib/recurring/run";
import { sealAmount } from "@/lib/data/seal";
import { recurringSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveRecurring(rawId: unknown, input: unknown): Promise<ActionResult> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const id = idResult.data;
  const parsed = recurringSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  if (v.endDate && v.endDate < v.startDate) {
    return { ok: false, error: "errors.generic", fieldErrors: { endDate: "validation.endBeforeStart" } };
  }
  const { supabase, user } = await requireUser();

  const rowId = id ?? crypto.randomUUID();
  const row = {
    type: v.type,
    account_id: v.accountId,
    category_id: v.categoryId,
    amount: null,
    amount_enc: sealAmount("recurring_transactions", "amount_enc", rowId, user.id, v.amount),
    description: v.description,
    frequency: v.frequency,
    start_date: v.startDate,
    end_date: v.endDate,
    remind_days_before: v.remindDaysBefore,
  };
  // Editing keeps the schedule position; only a new rule starts at its start date.
  const res = id
    ? await supabase.from("recurring_transactions").update(row).eq("id", id)
    : await supabase.from("recurring_transactions").insert({ ...row, id: rowId, user_id: user.id, next_run_date: v.startDate });
  if (res.error) return { ok: false, error: "errors.generic" };
  // The worker sweeps every 10 minutes; post anything already due right away for this user.
  await runRecurringForUser(supabase, user.id, today()).catch(() => undefined);
  refresh();
  return { ok: true };
}

export async function setRecurringActive(rawId: unknown, rawActive: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: idSchema, active: booleanSchema }).safeParse({ id: rawId, active: rawActive });
  if (!parsed.success) return { ok: false, error: "errors.notFound" };
  const { id, active } = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("recurring_transactions").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteRecurring(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("recurring_transactions").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
