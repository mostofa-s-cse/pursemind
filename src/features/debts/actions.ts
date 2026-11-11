"use server";

import { idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { sealAmount } from "@/lib/data/seal";
import { today } from "@/lib/dates";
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
  if (id) {
    const { error } = await supabase.from("debts").update(row).eq("id", id);
    if (error) return { ok: false, error: "errors.generic" };
  } else {
    const debtId = crypto.randomUUID();
    const { error } = await supabase.from("debts").insert({ ...row, id: debtId, user_id: user.id });
    if (error) return { ok: false, error: "errors.generic" };
    // Lending takes money out of the account, borrowing puts it in. It moves cash but is not income or expense,
    // so it is an adjustment (same as repayments).
    if (v.accountId) {
      const txId = crypto.randomUUID();
      const { error: txError } = await supabase.from("transactions").insert({
        id: txId,
        user_id: user.id,
        account_id: v.accountId,
        type: "adjustment",
        amount_enc: sealAmount("transactions", "amount_enc", txId, user.id, v.principal),
        is_outflow: v.direction === "lent",
        description: (v.direction === "lent" ? "Lent to " : "Borrowed from ") + v.personName,
        transaction_date: today(),
      });
      if (txError) {
        // Do not leave a debt that claims money moved when it did not.
        await supabase.from("debts").delete().eq("id", debtId);
        return { ok: false, error: "errors.generic" };
      }
    }
  }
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
  const { supabase, user } = await requireUser();
  // The repayment's transaction row needs its id before the insert, because the amount is sealed against it.
  const txId = crypto.randomUUID();
  const { error } = await supabase.rpc("record_debt_payment", {
    p_debt: v.debtId,
    p_amount: v.amount,
    p_account: v.accountId ?? undefined,
    p_date: v.date,
    ...(v.accountId ? { p_tx_id: txId, p_amount_enc: sealAmount("transactions", "amount_enc", txId, user.id, v.amount) } : {}),
  });
  if (error) {
    return /exceeds/.test(error.message)
      ? { ok: false, error: "errors.generic", fieldErrors: { amount: "validation.paymentTooMuch" } }
      : { ok: false, error: "errors.generic" };
  }
  refresh();
  return { ok: true };
}
