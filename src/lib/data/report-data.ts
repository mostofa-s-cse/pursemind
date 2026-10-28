import "server-only";
import { listAccounts } from "./accounts";
import { listGoals } from "./goals";
import { requireUser } from "./session";
import type { DateRange } from "@/lib/dates";
import { fromPaisa, subMoney, sumMoney, toPaisa } from "@/lib/money";

export type ExportRow = {
  date: string;
  type: string;
  account: string;
  category: string;
  description: string;
  amount: number;
  signed: number;
  notes: string;
};

/** All transactions in range with readable names, for CSV/Excel/PDF exports. */
export async function getExportRows(range: DateRange, limit = 20000): Promise<ExportRow[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("transactions")
    .select("transaction_date,type,amount,signed_amount,description,notes,account:accounts!transactions_account_id_user_id_fkey(name),category:categories!transactions_category_id_user_id_fkey(name)")
    .gte("transaction_date", range.from)
    .lte("transaction_date", range.to)
    .order("transaction_date", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((r) => {
    const x = r as unknown as { account: { name: string } | null; category: { name: string } | null } & typeof r;
    return {
      date: x.transaction_date,
      type: x.type,
      account: x.account?.name ?? "",
      category: x.category?.name ?? "",
      description: x.description ?? "",
      amount: Number(x.amount),
      signed: Number(x.signed_amount),
      notes: x.notes ?? "",
    };
  });
}

export async function getNetWorth() {
  const { supabase } = await requireUser();
  const [accounts, { data: debts }, { data: trend, error }] = await Promise.all([
    listAccounts(),
    supabase.from("debts").select("direction,principal,paid_amount").eq("is_settled", false),
    supabase.rpc("net_worth_by_month", { p_months: 12 }),
  ]);
  if (error) throw error;

  const byType = new Map<string, number>();
  for (const a of accounts) byType.set(a.type, fromPaisa((toPaisa(byType.get(a.type)) ) + toPaisa(a.current_balance)));
  const owedToMe = sumMoney((debts ?? []).filter((d) => d.direction === "lent").map((d) => subMoney(d.principal, d.paid_amount)));
  const iOwe = sumMoney((debts ?? []).filter((d) => d.direction === "borrowed").map((d) => subMoney(d.principal, d.paid_amount)));
  const accountsTotal = sumMoney(accounts.map((a) => a.current_balance));
  const assets = fromPaisa(toPaisa(accountsTotal) + toPaisa(owedToMe));

  return {
    byType: [...byType.entries()].map(([type, value]) => ({ type, value })),
    owedToMe,
    iOwe,
    assets,
    netWorth: subMoney(assets, iOwe),
    trend: (trend ?? []).map((t) => ({ monthEnd: t.month_end, balance: Number(t.balance) })),
  };
}

export async function getSavingsReport() {
  const goals = await listGoals();
  const accounts = (await listAccounts()).filter((a) => a.type === "savings");
  return {
    goals,
    savingsAccounts: accounts,
    goalsTotal: sumMoney(goals.map((g) => g.current_amount)),
    savingsAccountsTotal: sumMoney(accounts.map((a) => a.current_balance)),
    targetTotal: sumMoney(goals.map((g) => g.target_amount)),
  };
}
