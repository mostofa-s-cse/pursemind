import "server-only";
import { requireUser } from "./session";
import type { TransactionWithRefs } from "@/types/domain";

export type TxFilters = {
  q?: string;
  account?: string;
  category?: string;
  type?: string;
  from?: string;
  to?: string;
  sort?: "date" | "amount";
  dir?: "asc" | "desc";
  page?: number;
  pageSize?: number;
};

export const TX_SELECT =
  "*, account:accounts!transactions_account_id_user_id_fkey(id,name,color,icon), category:categories!transactions_category_id_user_id_fkey(id,name,name_bn,color,icon)";

/** Strip characters that carry meaning inside a PostgREST `or()` filter. */
const safeSearch = (s: string) => s.replace(/[%*,()\\]/g, " ").trim();

export async function listTransactions(f: TxFilters = {}) {
  const { supabase } = await requireUser();
  const pageSize = Math.min(f.pageSize ?? 25, 200);
  const page = Math.max(f.page ?? 1, 1);

  let q = supabase.from("transactions").select(TX_SELECT, { count: "exact" });
  if (f.account) q = q.eq("account_id", f.account);
  if (f.category) q = q.eq("category_id", f.category);
  if (f.type) q = q.eq("type", f.type);
  if (f.from) q = q.gte("transaction_date", f.from);
  if (f.to) q = q.lte("transaction_date", f.to);
  const term = f.q ? safeSearch(f.q) : "";
  if (term) q = q.or(`description.ilike.%${term}%,notes.ilike.%${term}%`);

  const ascending = f.dir === "asc";
  q = f.sort === "amount"
    ? q.order("amount", { ascending }).order("transaction_date", { ascending: false })
    : q.order("transaction_date", { ascending }).order("created_at", { ascending });

  const { data, count, error } = await q.range((page - 1) * pageSize, page * pageSize - 1);
  if (error) throw error;
  return { rows: (data ?? []) as unknown as TransactionWithRefs[], count: count ?? 0, page, pageSize };
}

export async function getTransaction(id: string): Promise<TransactionWithRefs | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("transactions").select(TX_SELECT).eq("id", id).maybeSingle();
  return (data as unknown as TransactionWithRefs) ?? null;
}

export async function recentTransactions(limit = 8) {
  return (await listTransactions({ pageSize: limit })).rows;
}
