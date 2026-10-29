import "server-only";
import { decodeCursor, encodeCursor, type CursorRow } from "@/lib/pagination/cursor";
import { requireUser } from "./session";
import type { TransactionWithRefs } from "@/types/domain";
import { pageRange } from "@/lib/schemas/pagination";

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
  "*, account:accounts!transactions_account_id_user_id_fkey(id,name,color,icon), category:categories!transactions_category_id_user_id_fkey(id,name,name_bn,color,icon)";

/** Strip characters that carry meaning inside a PostgREST `or()` filter. */
const safeSearch = (s: string) => s.replace(/[%*,()\\]/g, " ").trim();

export async function listTransactions(f: TxFilters = {}) {
  const { supabase } = await requireUser();
  const pageSize = Math.min(f.pageSize ?? 25, 200);
  const sort = f.sort === "amount" ? "amount" : "date";
  const ascending = f.dir === "asc";

  let q = supabase.from("transactions").select(TX_SELECT);
  if (f.account) q = q.eq("account_id", f.account);
  if (f.category) q = q.eq("category_id", f.category);
  if (f.type) q = q.eq("type", f.type);
  if (f.from) q = q.gte("transaction_date", f.from);
  if (f.to) q = q.lte("transaction_date", f.to);
  const term = f.q ? safeSearch(f.q) : "";
  if (term) q = q.or(`description.ilike.%${term}%,notes.ilike.%${term}%`);

  const cursor = f.after ? decodeCursor(sort, f.after) : null;
  const cmp = ascending ? "gt" : "lt";
  if (cursor) {
    q = q.or(
      sort === "amount"
        ? `amount.${cmp}.${cursor[0]},and(amount.eq.${cursor[0]},id.${cmp}.${cursor[1]})`
        : `transaction_date.${cmp}.${cursor[0]},and(transaction_date.eq.${cursor[0]},created_at.${cmp}.${cursor[1]}),and(transaction_date.eq.${cursor[0]},created_at.eq.${cursor[1]},id.${cmp}.${cursor[2]})`,
    );
  }

  q = sort === "amount"
    ? q.order("amount", { ascending }).order("id", { ascending })
    : q.order("transaction_date", { ascending }).order("created_at", { ascending }).order("id", { ascending });

  // One extra row tells us whether another page exists without counting anything.
  const { data, error } = await q.limit(pageSize + 1);
  if (error) throw error;

  const all = (data ?? []) as unknown as TransactionWithRefs[];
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
  const sort = f.sort === "amount" ? "amount" : "date";
  const ascending = f.dir === "asc";

  let q = supabase.from("transactions").select(TX_SELECT, { count: "exact" });
  if (f.account) q = q.eq("account_id", f.account);
  if (f.category) q = q.eq("category_id", f.category);
  if (f.type) q = q.eq("type", f.type);
  if (f.from) q = q.gte("transaction_date", f.from);
  if (f.to) q = q.lte("transaction_date", f.to);
  const term = f.q ? safeSearch(f.q) : "";
  if (term) q = q.or(`description.ilike.%${term}%,notes.ilike.%${term}%`);
  q = sort === "amount"
    ? q.order("amount", { ascending }).order("id", { ascending })
    : q.order("transaction_date", { ascending }).order("created_at", { ascending }).order("id", { ascending });

  const { from, to } = pageRange(f.page, f.size);
  const { data, count, error } = await q.range(from, to);
  if (!error) return { rows: (data ?? []) as unknown as TransactionWithRefs[], total: count ?? 0 };
  // A page past the last row is an error in PostgREST (no count either); return the total so the caller can clamp.
  if (error.code !== "PGRST103") throw error;
  return { rows: [], total: (await pageTransactions({ ...f, page: 1, size: f.size })).total };
}

export async function getTransaction(id: string): Promise<TransactionWithRefs | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("transactions").select(TX_SELECT).eq("id", id).maybeSingle();
  return (data as unknown as TransactionWithRefs) ?? null;
}

export async function recentTransactions(limit = 8) {
  return (await listTransactions({ pageSize: limit })).rows;
}
