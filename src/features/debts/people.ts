import { fromPaisa, toPaisa } from "@/lib/money";
import { today, type DateRange } from "@/lib/dates";
import type { Debt, DebtPayment } from "@/types/domain";

export type DebtRow = Pick<Debt, "id" | "person_name" | "direction" | "principal" | "paid_amount" | "due_date" | "notes" | "created_at">;
export type PaymentRow = Pick<DebtPayment, "id" | "debt_id" | "amount" | "payment_date" | "created_at">;

/** gave/took open a loan; recv/paid are repayments (they paid me back / I paid them back). */
export type LedgerKind = "gave" | "took" | "recv" | "paid";

export type LedgerEvent = {
  id: string;
  debtId: string;
  kind: LedgerKind;
  amount: number;
  date: string;
  note: string | null;
  /** Effect on what the person owes the user: positive means they owe more. */
  delta: number;
};

export type Person = {
  key: string;
  name: string;
  /** Positive: they owe the user. Negative: the user owes them. */
  balance: number;
  /** Oldest first. */
  events: LedgerEvent[];
  lastDate: string;
  /** Earliest due date among loans that are not fully repaid. */
  dueDate: string | null;
  openLent: number;
  openBorrowed: number;
};

/** Same person whatever the case, spacing or Unicode form: "Rahim", " rahim " and "RAHIM" are one key. */
export const personKey = (name: string): string => name.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

const dhakaDate = (iso: string) => today(new Date(iso));

export function buildPeople(debts: DebtRow[], payments: PaymentRow[], dateOf: (iso: string) => string = dhakaDate): Person[] {
  const byId = new Map(debts.map((d) => [d.id, d]));
  const people = new Map<string, { person: Person; rows: { e: LedgerEvent; at: string; order: number }[]; paisa: number }>();

  const slot = (name: string) => {
    const key = personKey(name);
    let s = people.get(key);
    if (!s) {
      s = {
        person: { key, name: name.normalize("NFC").trim().replace(/\s+/g, " "), balance: 0, events: [], lastDate: "", dueDate: null, openLent: 0, openBorrowed: 0 },
        rows: [],
        paisa: 0,
      };
      people.set(key, s);
    }
    return s;
  };

  // Oldest loan first, so the spelling the person was first saved with wins.
  for (const d of [...debts].sort((a, b) => a.created_at.localeCompare(b.created_at))) {
    const s = slot(d.person_name);
    const amount = toPaisa(d.principal);
    const lent = d.direction === "lent";
    s.rows.push({ e: { id: `d:${d.id}`, debtId: d.id, kind: lent ? "gave" : "took", amount: fromPaisa(amount), date: dateOf(d.created_at), note: d.notes, delta: fromPaisa(lent ? amount : -amount) }, at: d.created_at, order: 0 });
    s.paisa += lent ? amount : -amount;
    const remaining = amount - toPaisa(d.paid_amount);
    if (remaining > 0) {
      if (lent) s.person.openLent += remaining;
      else s.person.openBorrowed += remaining;
      if (d.due_date && (!s.person.dueDate || d.due_date < s.person.dueDate)) s.person.dueDate = d.due_date;
    }
  }
  for (const p of payments) {
    const d = byId.get(p.debt_id);
    if (!d) continue;
    const s = slot(d.person_name);
    const amount = toPaisa(p.amount);
    const lent = d.direction === "lent";
    s.rows.push({ e: { id: `p:${p.id}`, debtId: d.id, kind: lent ? "recv" : "paid", amount: fromPaisa(amount), date: p.payment_date, note: null, delta: fromPaisa(lent ? -amount : amount) }, at: p.created_at, order: 1 });
    s.paisa += lent ? -amount : amount;
  }

  return [...people.values()].map(({ person, rows, paisa }) => {
    rows.sort((a, b) => a.e.date.localeCompare(b.e.date) || a.order - b.order || a.at.localeCompare(b.at));
    return {
      ...person,
      balance: fromPaisa(paisa),
      events: rows.map((r) => r.e),
      lastDate: rows.length ? rows[rows.length - 1].e.date : "",
      openLent: fromPaisa(person.openLent),
      openBorrowed: fromPaisa(person.openBorrowed),
    };
  });
}

export type LedgerLine = LedgerEvent & { balance: number };

/** Events oldest first with the running balance after each one. The balance always counts from the very first record, whatever filter is applied later. */
export function withRunningBalance(events: LedgerEvent[]): LedgerLine[] {
  let paisa = 0;
  return events.map((e) => {
    paisa += toPaisa(e.delta);
    return { ...e, balance: fromPaisa(paisa) };
  });
}

export function inRange<T extends { date: string }>(lines: T[], range: DateRange | null): T[] {
  return range ? lines.filter((l) => l.date >= range.from && l.date <= range.to) : lines;
}

/** Splits a repayment over the person's open loans of one direction, oldest loan first. Null when it is more than they still owe. */
export function allocatePayment(open: { id: string; remaining: number }[], amount: number): { debtId: string; amount: number }[] | null {
  let left = toPaisa(amount);
  if (left <= 0) return null;
  const out: { debtId: string; amount: number }[] = [];
  for (const d of open) {
    if (left === 0) break;
    const take = Math.min(left, toPaisa(d.remaining));
    if (take <= 0) continue;
    out.push({ debtId: d.id, amount: fromPaisa(take) });
    left -= take;
  }
  return left === 0 ? out : null;
}

export type DebtSide = { amount: number; count: number; overdue: number };
export type DebtSummary = { owedToMe: DebtSide; iOwe: DebtSide };

/**
 * What people owe the user and what the user owes, one figure per person: someone lent to and borrowed from counts once,
 * as what is left between you. `count` is people, not loans; `overdue` is people with a loan past its due date.
 * The debts page and the dashboard both use this, so they always agree.
 */
export function summarizeDebts(people: Person[], todayDate: string): DebtSummary {
  const side = (list: Person[], amountOf: (p: Person) => number): DebtSide => ({
    amount: fromPaisa(list.reduce((a, p) => a + toPaisa(amountOf(p)), 0)),
    count: list.length,
    overdue: list.filter((p) => p.dueDate !== null && p.dueDate < todayDate).length,
  });
  return {
    owedToMe: side(people.filter((p) => p.balance > 0), (p) => p.balance),
    iOwe: side(people.filter((p) => p.balance < 0), (p) => -p.balance),
  };
}
