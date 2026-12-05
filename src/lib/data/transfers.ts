import "server-only";
import { requireUser } from "./session";
import { plainTransfer } from "./row-mappers";
import { allRowsParallel } from "./ledger-core";
import { pageRange } from "@/lib/schemas/pagination";
import { searchTerm } from "@/lib/security/postgrest";
import { fromPaisa, toPaisa } from "@/lib/money";
import type { Transfer } from "@/types/domain";

export type TransferFilters = { q?: string; account?: string; from?: string; to?: string };

// Amounts and fees are ciphertext, so only these columns can be filtered in the database.
function filtered<Q extends { or: (f: string) => Q; gte: (c: string, v: string) => Q; lte: (c: string, v: string) => Q }>(q: Q, f: TransferFilters): Q {
  if (f.account) q = q.or(`from_account_id.eq.${f.account},to_account_id.eq.${f.account}`);
  if (f.from) q = q.gte("transfer_date", f.from);
  if (f.to) q = q.lte("transfer_date", f.to);
  const term = f.q ? searchTerm(f.q) : "";
  if (term) q = q.or(`description.ilike.%${term}%`);
  return q;
}

/** One numbered page of transfers, newest first, with the total for "x–y of n". Only the rows on screen are fetched. */
export async function pageTransfers(f: TransferFilters & { page: number; size: number }): Promise<{ rows: Transfer[]; total: number }> {
  const { supabase } = await requireUser();
  const { from, to } = pageRange(f.page, f.size);
  const { data, count, error } = await filtered(supabase.from("transfers").select("*", { count: "exact" }), f)
    .order("transfer_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(from, to);
  if (!error) return { rows: (data ?? []).map((r) => plainTransfer(r)), total: count ?? 0 };
  // A page past the last row is an error in PostgREST (no count either); return the total so the caller can clamp.
  if (error.code !== "PGRST103") throw error;
  return { rows: [], total: (await pageTransfers({ ...f, page: 1, size: f.size })).total };
}

/** What the transfers matching the filters moved and what they cost in fees, over every page. */
export async function transferTotals(f: TransferFilters): Promise<{ moved: number; fees: number }> {
  const { supabase } = await requireUser();
  const rows = await allRowsParallel((from, to) =>
    filtered(supabase.from("transfers").select("id, user_id, amount_enc, fee_enc", { count: "exact" }), f).order("id").range(from, to),
  );
  let moved = 0;
  let fees = 0;
  for (const r of rows) {
    const t = plainTransfer(r);
    moved += toPaisa(t.amount);
    fees += toPaisa(t.fee);
  }
  return { moved: fromPaisa(moved), fees: fromPaisa(fees) };
}
