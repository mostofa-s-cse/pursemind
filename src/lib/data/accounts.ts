import "server-only";
import { cache } from "react";
import { accountBalanceHistory, accountTotals, balanceSeries } from "./aggregates";
import { loadLedger } from "./ledger";
import { requireUser } from "./session";
import type { Account } from "@/types/domain";

export const listAccounts = cache(async (opts: { includeInactive?: boolean } = {}): Promise<Account[]> => {
  const { accounts } = await loadLedger();
  return opts.includeInactive ? accounts : accounts.filter((a) => a.is_active);
});

/** What a dropdown needs: id and name of the active accounts. One small query, no balances, so the layout never loads the ledger. */
export type AccountOption = Pick<Account, "id" | "name" | "icon" | "color" | "provider">;
export const listAccountOptions = cache(async (): Promise<AccountOption[]> => {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("accounts").select("id, name, icon, color, provider").eq("is_active", true).order("created_at", { ascending: true }).order("id");
  if (error) throw error;
  return data ?? [];
});

export async function getAccount(id: string): Promise<Account | null> {
  const { accounts } = await loadLedger();
  return accounts.find((a) => a.id === id) ?? null;
}

export type AccountTotals = Record<string, { income: number; expense: number }>;

export async function getAccountTotals(from: string, to: string): Promise<AccountTotals> {
  const { txs } = await loadLedger();
  return Object.fromEntries(Object.entries(accountTotals(txs, { from, to })).map(([id, v]) => [id, { income: v.income / 100, expense: v.expense / 100 }]));
}

export async function getBalanceHistory(accountId: string, from: string, to: string) {
  const { accountsP, txs } = await loadLedger();
  const acc = accountsP.find((a) => a.id === accountId);
  if (!acc) return [];
  return accountBalanceHistory(acc.opening_paisa, txs.filter((t) => t.account_id === accountId), { from, to }).map((p) => ({ day: p.day, balance: p.balance / 100 }));
}

/** Total balance of the active accounts, one point per day for the last `days` days ending `endDate` (rupees). */
export async function getTotalBalanceSeries(endDate: string, days = 30): Promise<{ day: string; value: number }[]> {
  const { accountsP, txs } = await loadLedger();
  return balanceSeries(accountsP, txs, days, endDate).map((p) => ({ day: p.day, value: p.balance / 100 }));
}
