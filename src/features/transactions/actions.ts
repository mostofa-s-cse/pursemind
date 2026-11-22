"use server";

import { idSchema, nullableIdSchema, receiptPathSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { listAccountOptions, type AccountOption } from "@/lib/data/accounts";
import { listCategories } from "@/lib/data/categories";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult, Category } from "@/types/domain";
import { sealAmount } from "@/lib/data/seal";
import { transactionSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");

/** What the add/edit dialog needs. Loaded when the dialog opens, so pages that never open it do not pay for these two queries. */
export async function getTransactionFormOptions(): Promise<ActionResult<{ accounts: AccountOption[]; categories: Category[] }>> {
  await requireUser();
  const [accounts, categories] = await Promise.all([listAccountOptions(), listCategories()]);
  return { ok: true, data: { accounts, categories } };
}

export async function saveTransaction(rawId: unknown, input: unknown): Promise<ActionResult<{ id: string }>> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const id = idResult.data;
  const parsed = transactionSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();

  if (v.splits) {
    const ids = v.splits.map((l) => l.categoryId);
    const { data: cats } = await supabase.from("categories").select("id").in("id", ids).eq("kind", "expense");
    if ((cats?.length ?? 0) !== ids.length) {
      return { ok: false, error: "errors.generic", fieldErrors: { splits: "validation.categoryMismatch" } };
    }
  } else if (v.categoryId) {
    const { data: cat } = await supabase.from("categories").select("kind").eq("id", v.categoryId).maybeSingle();
    if (!cat || (v.type !== "adjustment" && cat.kind !== v.type)) {
      return { ok: false, error: "errors.generic", fieldErrors: { categoryId: "validation.categoryMismatch" } };
    }
  }

  // The row id is part of the ciphertext's authenticated data, so it exists before the insert.
  const rowId = id ?? crypto.randomUUID();
  const row = {
    // A split transaction keeps its first line's account here; the lines carry the real account of each part.
    account_id: v.splits?.[0]?.accountId ?? v.accountId,
    type: v.type,
    amount_enc: sealAmount("transactions", "amount_enc", rowId, user.id, v.amount),
    is_outflow: v.type === "adjustment" ? v.isOutflow : false,
    category_id: v.type === "adjustment" || v.splits ? null : v.categoryId,
    description: v.description,
    transaction_date: v.date,
    notes: v.notes,
    receipt_url: v.receiptPath,
  };

  const res = id
    ? await supabase.from("transactions").update(row).eq("id", id).select("id").single()
    : await supabase.from("transactions").insert({ ...row, id: rowId, user_id: user.id, client_request_id: v.requestId ?? null }).select("id").single();

  // 23505 on client_request_id means this exact submission already went through: report success, create nothing.
  if (res.error?.code === "23505" && v.requestId) {
    refresh();
    return { ok: true };
  }
  if (res.error) return { ok: false, error: "errors.generic" };

  if (v.splits || id) {
    const lines = (v.splits ?? []).map((l, position) => {
      const lineId = crypto.randomUUID();
      return { id: lineId, category_id: l.categoryId, account_id: l.accountId, amount_enc: sealAmount("transaction_splits", "amount_enc", lineId, user.id, l.amount), position };
    });
    const { error } = await supabase.rpc("replace_transaction_splits", { p_transaction_id: rowId, p_lines: lines });
    if (error) {
      if (!id) await supabase.from("transactions").delete().eq("id", rowId);
      return { ok: false, error: "errors.generic" };
    }
  }
  refresh();
  return { ok: true, data: { id: res.data.id } };
}

export async function deleteTransaction(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { data: tx } = await supabase.from("transactions").select("transfer_id, receipt_url").eq("id", id).maybeSingle();
  if (!tx) return { ok: false, error: "errors.notFound" };
  // Transfer legs and their fee are one unit: remove the whole transfer so balances stay consistent.
  if (tx.transfer_id) {
    const { error } = await supabase.from("transfers").delete().eq("id", tx.transfer_id);
    if (error) return { ok: false, error: "errors.generic" };
  } else {
    const { error } = await supabase.from("transactions").delete().eq("id", id);
    if (error) return { ok: false, error: "errors.generic" };
  }
  if (tx.receipt_url) await supabase.storage.from("receipts").remove([tx.receipt_url]);
  refresh();
  return { ok: true };
}

export async function getReceiptUrl(rawPath: unknown): Promise<string | null> {
  const parsed = receiptPathSchema.safeParse(rawPath);
  if (!parsed.success) return null;
  const path = parsed.data;
  const { supabase, user } = await requireUser();
  if (!path.startsWith(`${user.id}/`)) return null; // storage RLS enforces this too; fail early
  const { data } = await supabase.storage.from("receipts").createSignedUrl(path, 60 * 10);
  return data?.signedUrl ?? null;
}
