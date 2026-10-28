import "server-only";
import { cache } from "react";
import { requireUser } from "./session";
import type { Account } from "@/types/domain";

export const listAccounts = cache(async (opts: { includeInactive?: boolean } = {}): Promise<Account[]> => {
  const { supabase } = await requireUser();
  let q = supabase.from("accounts").select("*").order("created_at", { ascending: true });
  if (!opts.includeInactive) q = q.eq("is_active", true);
  const { data, error } = await q;
  if (error) throw error;
  return data ?? [];
});

export async function getAccount(id: string): Promise<Account | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase.from("accounts").select("*").eq("id", id).maybeSingle();
  return data;
}

export type AccountTotals = Record<string, { income: number; expense: number }>;

export async function getAccountTotals(from: string, to: string): Promise<AccountTotals> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("account_totals", { p_from: from, p_to: to });
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((r) => [r.account_id, { income: Number(r.income), expense: Number(r.expense) }]));
}

export async function getBalanceHistory(accountId: string, from: string, to: string) {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("account_balance_history", {
    p_account: accountId,
    p_from: from,
    p_to: to,
  });
  if (error) throw error;
  return (data ?? []).map((r) => ({ day: r.day, balance: Number(r.balance) }));
}
