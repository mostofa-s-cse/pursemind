import "server-only";
import { cache } from "react";
import { requireUser } from "./session";
import { today } from "@/lib/dates";
import { buildPeople, summarizeDebts, type DebtSide, type DebtSummary, type Person } from "@/features/debts/people";

export type { DebtSide, DebtSummary };

/** Every person the user has debts with, built once per request however many cards ask for it. */
export const loadDebtPeople = cache(async (): Promise<Person[]> => {
  const { supabase } = await requireUser();
  const [debts, payments] = await Promise.all([
    supabase.from("debts").select("id, person_name, direction, principal, paid_amount, due_date, notes, created_at"),
    supabase.from("debt_payments").select("id, debt_id, amount, payment_date, created_at"),
  ]);
  if (debts.error) throw debts.error;
  if (payments.error) throw payments.error;
  return buildPeople(debts.data ?? [], payments.data ?? []);
});

/** What people owe the user and what the user owes, per person, so it matches the debts page. */
export async function getDebtSummary(): Promise<DebtSummary> {
  return summarizeDebts(await loadDebtPeople(), today());
}

export type UpcomingDebt = { id: string; person: string; direction: "lent" | "borrowed"; remaining: number; dueDate: string };

/** People with money still open and a loan due on or before `until` (overdue first), soonest first. One row per person. */
export async function listUpcomingDebts(until: string, limit = 5): Promise<UpcomingDebt[]> {
  const people = await loadDebtPeople();
  return people
    .filter((p) => p.balance !== 0 && p.dueDate !== null && p.dueDate <= until)
    .sort((a, b) => (a.dueDate as string).localeCompare(b.dueDate as string) || a.name.localeCompare(b.name))
    .slice(0, limit)
    .map((p) => ({ id: p.key, person: p.name, direction: p.balance > 0 ? ("lent" as const) : ("borrowed" as const), remaining: Math.abs(p.balance), dueDate: p.dueDate as string }));
}
