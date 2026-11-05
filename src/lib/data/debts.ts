import "server-only";
import { requireUser } from "./session";
import { today } from "@/lib/dates";
import { subMoney, sumMoney } from "@/lib/money";

export type DebtSide = { amount: number; count: number; overdue: number };
export type DebtSummary = { owedToMe: DebtSide; iOwe: DebtSide };

/** Open (not settled) debts in each direction: what people still owe the user (lent) and what the user still owes (borrowed). */
export async function getDebtSummary(): Promise<DebtSummary> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("debts").select("direction, principal, paid_amount, due_date").eq("is_settled", false);
  if (error) throw error;
  const now = today();
  const side = (direction: "lent" | "borrowed"): DebtSide => {
    const rows = (data ?? []).filter((d) => d.direction === direction);
    return {
      amount: sumMoney(rows.map((d) => subMoney(d.principal, d.paid_amount))),
      count: rows.length,
      overdue: rows.filter((d) => d.due_date && d.due_date < now).length,
    };
  };
  return { owedToMe: side("lent"), iOwe: side("borrowed") };
}

export type UpcomingDebt = { id: string; person: string; direction: "lent" | "borrowed"; remaining: number; dueDate: string };

/** Open debts due on or before `until` (so overdue ones come first), soonest first. */
export async function listUpcomingDebts(until: string, limit = 5): Promise<UpcomingDebt[]> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase
    .from("debts")
    .select("id, person_name, direction, principal, paid_amount, due_date")
    .eq("is_settled", false)
    .not("due_date", "is", null)
    .lte("due_date", until)
    .order("due_date", { ascending: true })
    .limit(limit);
  if (error) throw error;
  return (data ?? []).map((d) => ({
    id: d.id,
    person: d.person_name,
    direction: d.direction as "lent" | "borrowed",
    remaining: subMoney(d.principal, d.paid_amount),
    dueDate: d.due_date as string,
  }));
}
