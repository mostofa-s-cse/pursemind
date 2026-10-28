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
  /** Opaque keyset cursor returned by a previous call (`nextCursor`). */
  after?: string;
  pageSize?: number;
};

export const TX_SELECT =
  "*, account:accounts!transactions_account_id_user_id_fkey(id,name,color,icon), category:categories!transactions_category_id_user_id_fkey(id,name,name_bn,color,icon)";

/** Strip characters that carry meaning inside a PostgREST `or()` filter. */
const safeSearch = (s: string) => s.replace(/[%*,()\\]/g, " ").trim();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/;
const AMOUNT = /^\d{1,16}(?:\.\d{1,2})?$/;

type Row = { id: string; created_at: string; transaction_date: string; amount: number | string };

/**
 * Keyset pagination: cost depends on the page size, not on how deep you page, and no exact count is
 * taken (counting every row a user owns is what made offset pagination slow for large histories).
 * The cursor is the last row's sort key; values are validated before they reach the filter string.
 */
const encodeCursor = (sort: "date" | "amount", r: Row) =>
  Buffer.from(JSON.stringify(sort === "amount" ? [String(r.amount), r.id] : [r.transaction_date, r.created_at, r.id])).toString("base64url");

function decodeCursor(sort: "date" | "amount", raw: string): string[] | null {
  try {
    const parts = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as unknown;
    if (!Array.isArray(parts) || !parts.every((p) => typeof p === "string")) return null;
    const ok =
      sort === "amount"
        ? parts.length === 2 && AMOUNT.test(parts[0]) && UUID.test(parts[1])
        : parts.length === 3 && DATE.test(parts[0]) && TIMESTAMP.test(parts[1]) && UUID.test(parts[2]);
    return ok ? parts : null;
  } catch {
    return null;
  }
}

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
    nextCursor: hasMore ? encodeCursor(sort, rows[rows.length - 1] as unknown as Row) : null,
    pageSize,
  };
}

export async function getTransaction(id: string): Promise<TransactionWithRefs | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("transactions").select(TX_SELECT).eq("id", id).maybeSingle();
  return (data as unknown as TransactionWithRefs) ?? null;
}

export async function recentTransactions(limit = 8) {
  return (await listTransactions({ pageSize: limit })).rows;
}
