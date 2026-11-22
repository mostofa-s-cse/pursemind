import "server-only";
import { decodeCursor, encodeCursor, type CursorRow } from "@/lib/pagination/cursor";
import { requireUser } from "./session";
import type { TransactionWithRefs } from "@/types/domain";
import { pageRange } from "@/lib/schemas/pagination";
import { searchTerm } from "@/lib/security/postgrest";
import { allRowsParallel } from "./ledger-core";
import { plainTransaction } from "./row-mappers";

export type TxFilters = {
  q?: string;
  account?: string;
  category?: string;
  type?: string;
  from?: string;
  to?: string;
  sort?: "date" | "amount";
  dir?: "asc" | "desc";
  /** Opaque keyset cursor returned by a previous call (`nextCursor`). */
  after?: string;
  pageSize?: number;
};

export const TX_SELECT =
  "*, account:accounts!transactions_account_id_user_id_fkey(id,name,color,icon), category:categories!transactions_category_id_user_id_fkey(id,name,name_bn,color,icon), splits:transaction_splits(id,user_id,category_id,account_id,amount_enc,position,account:accounts!transaction_splits_account_fkey(id,name),category:categories!transaction_splits_category_id_user_id_fkey(id,name,name_bn,color,icon))";

/** Strip characters that carry meaning inside a PostgREST `or()` filter. */

type Query = ReturnType<ReturnType<Awaited<ReturnType<typeof requireUser>>["supabase"]["from"]>["select"]>;

/** Every filter except amount, which lives in ciphertext: amount sorting is done in the app after decrypting. */
function filtered(q: Query, f: Pick<TxFilters, "account" | "category" | "type" | "from" | "to" | "q">) {
  if (f.account) q = q.or(`account_id.eq.${f.account},split_account_ids.cs.{${f.account}}`);
  if (f.category) q = q.or(`category_id.eq.${f.category},split_category_ids.cs.{${f.category}}`);
  if (f.type) q = q.eq("type", f.type);
  if (f.from) q = q.gte("transaction_date", f.from);
  if (f.to) q = q.lte("transaction_date", f.to);
  const term = f.q ? searchTerm(f.q) : "";
  if (term) q = q.or(`description.ilike.%${term}%,notes.ilike.%${term}%`);
  return q;
}

const decrypt = (rows: unknown[]) => rows.map((r) => plainTransaction(r as never)) as unknown as TransactionWithRefs[];
const byAmount = (ascending: boolean) => (a: TransactionWithRefs, b: TransactionWithRefs) =>
  (a.amount - b.amount || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)) * (ascending ? 1 : -1);

/** All rows matching the filters, decrypted and sorted by amount. */
async function allByAmount(f: Pick<TxFilters, "account" | "category" | "type" | "from" | "to" | "q" | "dir">) {
  const { supabase } = await requireUser();
  const rows = await allRowsParallel((from, to) => filtered(supabase.from("transactions").select(TX_SELECT, { count: "exact" }), f).order("id").range(from, to));
  return decrypt(rows).sort(byAmount(f.dir === "asc"));
}

export async function listTransactions(f: TxFilters = {}) {
  const { supabase } = await requireUser();
  const pageSize = Math.min(f.pageSize ?? 25, 200);
  const sort = f.sort === "amount" ? "amount" : "date";
  const ascending = f.dir === "asc";
  const cursor = f.after ? decodeCursor(sort, f.after) : null;

  if (sort === "amount") {
    let all = await allByAmount(f);
    if (cursor) {
      const cmp = byAmount(ascending);
      const at = { amount: Number(cursor[0]), id: cursor[1] } as TransactionWithRefs;
      all = all.filter((r) => cmp(r, at) > 0);
    }
    const rows = all.slice(0, pageSize);
    const hasMore = all.length > pageSize;
    return { rows, hasMore, nextCursor: hasMore ? encodeCursor(sort, rows[rows.length - 1] as unknown as CursorRow) : null, pageSize };
  }

  let q = filtered(supabase.from("transactions").select(TX_SELECT), f);
  const cmp = ascending ? "gt" : "lt";
  if (cursor) {
    q = q.or(
      `transaction_date.${cmp}.${cursor[0]},and(transaction_date.eq.${cursor[0]},created_at.${cmp}.${cursor[1]}),and(transaction_date.eq.${cursor[0]},created_at.eq.${cursor[1]},id.${cmp}.${cursor[2]})`,
    );
  }
  q = q.order("transaction_date", { ascending }).order("created_at", { ascending }).order("id", { ascending });

  // One extra row tells us whether another page exists without counting anything.
  const { data, error } = await q.limit(pageSize + 1);
  if (error) throw error;

  const all = decrypt(data ?? []);
  const rows = all.slice(0, pageSize);
  const hasMore = all.length > pageSize;
  return {
    rows,
    hasMore,
    nextCursor: hasMore ? encodeCursor(sort, rows[rows.length - 1] as unknown as CursorRow) : null,
    pageSize,
  };
}

/**
 * One numbered page for the transactions table: same filters and sort as listTransactions, plus the total so the
 * table can show "x–y of n" and jump to any page. Only the rows on screen are fetched.
 */
export async function pageTransactions(f: Omit<TxFilters, "after" | "pageSize"> & { page: number; size: number }): Promise<{ rows: TransactionWithRefs[]; total: number }> {
  const { supabase } = await requireUser();
  const ascending = f.dir === "asc";
  const { from, to } = pageRange(f.page, f.size);

  if (f.sort === "amount") {
    const all = await allByAmount(f);
    return { rows: all.slice(from, to + 1), total: all.length };
  }

  const q = filtered(supabase.from("transactions").select(TX_SELECT, { count: "exact" }), f)
    .order("transaction_date", { ascending })
    .order("created_at", { ascending })
    .order("id", { ascending });
  const { data, count, error } = await q.range(from, to);
  if (!error) return { rows: decrypt(data ?? []), total: count ?? 0 };
  // A page past the last row is an error in PostgREST (no count either); return the total so the caller can clamp.
  if (error.code !== "PGRST103") throw error;
  return { rows: [], total: (await pageTransactions({ ...f, page: 1, size: f.size })).total };
}

export async function getTransaction(id: string): Promise<TransactionWithRefs | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("transactions").select(TX_SELECT).eq("id", id).maybeSingle();
  return data ? decrypt([data])[0] : null;
}

export async function recentTransactions(limit = 8) {
  return (await listTransactions({ pageSize: limit })).rows;
}
