import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { amountAad, decryptAmount } from "@/lib/money-crypto";
import { accountBalances, type AccountP, type TxP } from "./aggregates";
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
  const txRows = await allRows((from, to) =>
    supabase
      .from("transactions")
      .select("id,user_id,account_id,category_id,type,is_outflow,transaction_date,amount_enc")
      .order("transaction_date")
      .order("id")
      .range(from, to),
  );

  const txs: TxP[] = txRows.map((r) => {
    if (typeof r.amount_enc !== "string") throw new Error(`transactions.amount_enc is empty for row ${r.id}`);
    return {
      id: r.id,
      account_id: r.account_id,
      category_id: r.category_id,
      type: r.type,
      is_outflow: r.is_outflow,
      transaction_date: r.transaction_date,
      paisa: decryptAmount(r.amount_enc, amountAad("transactions", "amount_enc", r.id, r.user_id), key),
    };
  });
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
