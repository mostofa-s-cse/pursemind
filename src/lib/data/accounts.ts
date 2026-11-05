import "server-only";
import { cache } from "react";
import { accountBalanceHistory, accountTotals } from "./aggregates";
import { loadLedger } from "./ledger";
import type { Account } from "@/types/domain";

export const listAccounts = cache(async (opts: { includeInactive?: boolean } = {}): Promise<Account[]> => {
  const { accounts } = await loadLedger();
  return opts.includeInactive ? accounts : accounts.filter((a) => a.is_active);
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
