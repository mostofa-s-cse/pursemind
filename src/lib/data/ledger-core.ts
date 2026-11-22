import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { amountAad, decryptAmount } from "@/lib/money-crypto";
import { accountBalances, expandByAccount, type AccountP, type TxP } from "./aggregates";
import type { Account } from "@/types/domain";

type Client = SupabaseClient<Database>;
const PAGE = 1000;

/** PostgREST returns at most 1000 rows per request; walk the pages until one comes back short. */
export async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
    if ((data?.length ?? 0) < PAGE) return out;
  }
}

type PageResult<T> = PromiseLike<{ data: T[] | null; count?: number | null; error: { message: string } | null }>;

/**
 * Like allRows, but the first page also returns the total, so every remaining page is requested at once instead of one
 * after the other: a 50,000-row ledger costs two round trips, not fifty. Rows are ordered by a unique key by the caller.
 */
export async function allRowsParallel<T extends { id: string }>(page: (from: number, to: number) => PageResult<T>): Promise<T[]> {
  const first = await page(0, PAGE - 1);
  if (first.error) throw new Error(first.error.message);
  const rows = first.data ?? [];
  const total = first.count ?? rows.length;
  if (rows.length < PAGE || total <= PAGE) return rows;
  const rest = await Promise.all(Array.from({ length: Math.ceil(total / PAGE) - 1 }, (_, i) => page((i + 1) * PAGE, (i + 2) * PAGE - 1)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  for (const r of rest) {
    if (r.error) throw new Error(r.error.message);
    for (const row of r.data ?? []) byId.set(row.id, row);
  }
  return [...byId.values()];
}

const money = (paisa: number) => paisa / 100;

export type Ledger = {
  /** Every account, balance computed from its opening balance and decrypted transactions. */
  accounts: Account[];
  accountsP: AccountP[];
  txs: TxP[];
};

/** Reads and decrypts every account and transaction of the signed-in user (row level security scopes the query). */
export async function loadLedgerFrom(supabase: Client, key?: string): Promise<Ledger> {
  const accRows = await allRows((from, to) =>
    supabase.from("accounts").select("*").order("created_at", { ascending: true }).order("id").range(from, to),
  );
  const txRows = await allRowsParallel((from, to) =>
    supabase
      .from("transactions")
      .select("id,user_id,account_id,category_id,type,is_outflow,transaction_date,amount_enc", { count: "exact" })
      .order("transaction_date")
      .order("id")
      .range(from, to),
  );
  const splitRows = await allRowsParallel((from, to) =>
    supabase
      .from("transaction_splits")
      .select("id,user_id,transaction_id,category_id,account_id,amount_enc", { count: "exact" })
      .order("transaction_id")
      .order("position")
      .order("id")
      .range(from, to),
  );
  const linesByTx = new Map<string, NonNullable<TxP["lines"]>>();
  for (const r of splitRows) {
    if (typeof r.amount_enc !== "string") throw new Error(`transaction_splits.amount_enc is empty for row ${r.id}`);
    const paisa = decryptAmount(r.amount_enc, amountAad("transaction_splits", "amount_enc", r.id, r.user_id), key);
    const lines = linesByTx.get(r.transaction_id) ?? [];
    lines.push({ category_id: r.category_id, account_id: r.account_id, paisa });
    linesByTx.set(r.transaction_id, lines);
  }

  const txs: TxP[] = expandByAccount(txRows.map((r) => {
    if (typeof r.amount_enc !== "string") throw new Error(`transactions.amount_enc is empty for row ${r.id}`);
    const lines = linesByTx.get(r.id);
    return {
      id: r.id,
      account_id: r.account_id,
      category_id: r.category_id,
      type: r.type,
      is_outflow: r.is_outflow,
      transaction_date: r.transaction_date,
      paisa: decryptAmount(r.amount_enc, amountAad("transactions", "amount_enc", r.id, r.user_id), key),
      ...(lines && { lines }),
    };
  }));
  const accountsP: AccountP[] = accRows.map((a) => {
    if (typeof a.opening_balance_enc !== "string") throw new Error(`accounts.opening_balance_enc is empty for row ${a.id}`);
    return {
      id: a.id,
      is_active: a.is_active,
      opening_paisa: decryptAmount(a.opening_balance_enc, amountAad("accounts", "opening_balance_enc", a.id, a.user_id), key),
    };
  });
  const balances = accountBalances(accountsP, txs);
  const accounts = accRows.map((a, i) => {
    const { opening_balance_enc: _enc, ...rest } = a;
    return { ...rest, opening_balance: money(accountsP[i].opening_paisa), current_balance: money(balances.get(a.id) ?? 0) } as Account;
  });
  return { accounts, accountsP, txs };
}
