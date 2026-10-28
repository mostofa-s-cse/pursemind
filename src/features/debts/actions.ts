"use server";

import { idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { debtSchema, paymentSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveDebt(rawId: unknown, input: unknown): Promise<ActionResult> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const id = idResult.data;
  const parsed = debtSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();
  const row = { person_name: v.personName, direction: v.direction, principal: v.principal, due_date: v.dueDate, notes: v.notes };
  const res = id
    ? await supabase.from("debts").update(row).eq("id", id)
    : await supabase.from("debts").insert({ ...row, user_id: user.id });
  if (res.error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteDebt(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("debts").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function recordPayment(input: unknown): Promise<ActionResult> {
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("record_debt_payment", {
    p_debt: v.debtId,
    p_amount: v.amount,
    p_account: v.accountId ?? undefined,
    p_date: v.date,
  });
  if (error) {
    return /exceeds/.test(error.message)
      ? { ok: false, error: "errors.generic", fieldErrors: { amount: "validation.paymentTooMuch" } }
      : { ok: false, error: "errors.generic" };
  }
  refresh();
  return { ok: true };
}
