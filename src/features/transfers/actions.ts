"use server";

import { idSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { transferSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function createTransfer(input: unknown): Promise<ActionResult> {
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase } = await requireUser();

  // One Postgres function = one DB transaction: both balances and the fee change together or not at all.
  const { error } = await supabase.rpc("create_transfer", {
    p_from: v.fromAccountId,
    p_to: v.toAccountId,
    p_amount: v.amount,
    p_fee: v.fee,
    p_date: v.date,
    p_description: v.description ?? undefined,
    p_request_id: v.requestId,
  });
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteTransfer(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("transfers").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
