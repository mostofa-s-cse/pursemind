"use server";

import { z } from "zod";

import { booleanSchema, idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { accountSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function saveAccount(rawId: unknown, input: unknown): Promise<ActionResult<{ id: string }>> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const id = idResult.data;
  const parsed = accountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  const row = {
    name: v.name,
    type: v.type,
    provider: v.type === "mobile_wallet" || v.type === "bank" ? v.provider : null,
    opening_balance: v.openingBalance,
    account_last4: v.accountLast4,
    color: v.color,
    icon: v.icon,
  };

  const res = id
    ? await supabase.from("accounts").update(row).eq("id", id).select("id").single()
    : await supabase.from("accounts").insert({ ...row, user_id: user.id }).select("id").single();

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
