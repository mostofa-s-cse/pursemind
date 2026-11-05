"use server";

import { idSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { buildTransfer } from "./build-transfer";
import { transferSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

export async function createTransfer(input: unknown): Promise<ActionResult> {
  const parsed = transferSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  // The same submission twice (double tap, retry) must create one transfer.
  if (v.requestId) {
    const { data: existing } = await supabase.from("transfers").select("id").eq("client_request_id", v.requestId).maybeSingle();
    if (existing) return { ok: true };
  }

  const { data: feeCat } = await supabase.from("categories").select("id").eq("slug", "transfer-fees").maybeSingle();
  let rows;
  try {
    rows = buildTransfer(
      {
        userId: user.id,
        fromAccountId: v.fromAccountId,
        toAccountId: v.toAccountId,
        amount: v.amount,
        fee: v.fee ?? 0,
        date: v.date,
        description: v.description ?? null,
        requestId: v.requestId ?? null,
        feeCategoryId: feeCat?.id ?? null,
        newId: () => crypto.randomUUID(),
      },
    );
  } catch {
    return { ok: false, error: "errors.generic" };
  }

  // Amounts are ciphertext, so the database cannot do this in one function any more: insert the transfer, then its
  // legs (one statement), and take the transfer back out if the legs fail. Deleting it cascades to any legs.
  const { error: transferError } = await supabase.from("transfers").insert(rows.transfer);
  if (transferError) return transferError.code === "23505" ? { ok: true } : { ok: false, error: "errors.generic" };
  const { error: legsError } = await supabase.from("transactions").insert(rows.transactions);
  if (legsError) {
    await supabase.from("transfers").delete().eq("id", rows.transfer.id);
    return { ok: false, error: "errors.generic" };
  }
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
