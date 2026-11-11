"use server";

import { z } from "zod";

import { booleanSchema, idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { listAccountOptions, type AccountOption } from "@/lib/data/accounts";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { sealAmount } from "@/lib/data/seal";
import { accountSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

/** Id and name of the active accounts, for a dropdown inside a dialog. Called when the dialog opens, not with the page. */
export async function getAccountOptions(): Promise<ActionResult<{ accounts: AccountOption[] }>> {
  await requireUser();
  return { ok: true, data: { accounts: await listAccountOptions() } };
}

export async function saveAccount(rawId: unknown, input: unknown): Promise<ActionResult<{ id: string }>> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const id = idResult.data;
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  // Bank and card details only belong on bank and savings accounts.
  const hasBankDetails = v.type === "bank" || v.type === "savings";
  const rowId = id ?? crypto.randomUUID();
  const row = {
    name: v.name,
    type: v.type,
    provider: v.type === "mobile_wallet" || v.type === "bank" ? v.provider : null,
    opening_balance_enc: sealAmount("accounts", "opening_balance_enc", rowId, user.id, v.openingBalance),
    color: v.color,
    icon: v.icon,
    bank_name: hasBankDetails ? v.bankName : null,
    account_number: hasBankDetails ? v.accountNumber : null,
    account_holder: hasBankDetails ? v.accountHolder : null,
    branch_name: hasBankDetails ? v.branchName : null,
    bank_address: hasBankDetails ? v.bankAddress : null,
    card_number: hasBankDetails && v.cardNumber && v.cardNumber.length > 4 ? v.cardNumber : null,
    card_last4: hasBankDetails && v.cardNumber ? v.cardNumber.slice(-4) : null,
    card_expiry: hasBankDetails ? v.cardExpiry : null,
    card_type: hasBankDetails ? v.cardType : null,
  };

  // The card face shows the account number; the short form is derived from it (bank and savings only, other types keep theirs).
  if (hasBankDetails) Object.assign(row, { account_last4: v.accountNumber && /\d{4}$/.test(v.accountNumber) ? v.accountNumber.slice(-4) : null });

  const res = id
    ? await supabase.from("accounts").update(row).eq("id", id).select("id").single()
    : await supabase.from("accounts").insert({ ...row, id: rowId, user_id: user.id }).select("id").single();

  if (res.error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true, data: { id: res.data.id } };
}

export async function setAccountActive(rawId: unknown, rawActive: unknown): Promise<ActionResult> {
  const parsed = z.object({ id: idSchema, active: booleanSchema }).safeParse({ id: rawId, active: rawActive });
  if (!parsed.success) return { ok: false, error: "errors.notFound" };
  const { id, active } = parsed.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("accounts").update({ is_active: active }).eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

/** Deleting removes the account's transactions and transfers too (FK cascade). The UI warns first. */
export async function deleteAccount(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("accounts").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
