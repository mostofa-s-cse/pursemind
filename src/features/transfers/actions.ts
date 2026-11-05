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

  // Amounts are ciphertext, so the app builds the rows; the database writes the transfer and its legs in ONE transaction
  // (nothing half-written on failure) and returns the existing transfer when the same request id comes again.
  const { error } = await supabase.rpc("create_transfer_rows", { p_transfer: rows.transfer, p_legs: rows.transactions });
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
