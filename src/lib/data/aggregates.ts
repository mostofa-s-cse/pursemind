import { addDays, endOfMonth, format, parseISO, startOfMonth, startOfWeek, subMonths } from "date-fns";

/**
 * Report maths over decrypted rows. Amounts are encrypted in the database, so Postgres cannot add them up;
 * these functions replace the old category_totals / cashflow / account_totals / account_balance_history /
 * net_worth_by_month SQL functions. Everything is integer paisa; dates are YYYY-MM-DD strings, compared as strings.
 */
export type TxP = {
  id: string;
  account_id: string;
  category_id: string | null;
  type: string;
  is_outflow: boolean;
  transaction_date: string;
  /** The decrypted amount, always positive. */
  paisa: number;
  /** Split expense: one entry per line; the parent's own category_id is then null. */
  lines?: { category_id: string | null; account_id?: string | null; paisa: number }[];
};
export type AccountP = { id: string; opening_paisa: number; is_active: boolean };
export type Bucket = "day" | "week" | "month";

const iso = (d: Date) => format(d, "yyyy-MM-dd");
const inRange = (t: TxP, from: string, to: string) => t.transaction_date >= from && t.transaction_date <= to;

/** Effect on the account: income +, expense -, transfer and adjustment legs by direction. */
export const signed = (t: TxP): number => (t.type === "income" ? t.paisa : t.type === "expense" ? -t.paisa : t.is_outflow ? -t.paisa : t.paisa);

/**
 * A split expense whose lines are paid from different accounts becomes one entry per account (same id, that account's
 * lines, amount = their sum), so balances, cash flow and per-account reports need no special case. Lines without an
 * account (saved before per-line accounts) use the transaction's own account.
 */
export function expandByAccount(txs: TxP[]): TxP[] {
  const out: TxP[] = [];
  for (const t of txs) {
    if (!t.lines?.length) {
      out.push(t);
      continue;
    }
    const groups = new Map<string, NonNullable<TxP["lines"]>>();
    for (const l of t.lines) {
      const acc = l.account_id ?? t.account_id;
      groups.set(acc, [...(groups.get(acc) ?? []), l]);
    }
    if (groups.size === 1) {
      const [acc] = groups.keys();
      out.push(acc === t.account_id ? t : { ...t, account_id: acc });
      continue;
    }
    for (const [acc, lines] of groups) out.push({ ...t, account_id: acc, paisa: lines.reduce((n, l) => n + l.paisa, 0), lines });
  }
  return out;
}

export function accountBalances(accounts: AccountP[], txs: TxP[]): Map<string, number> {
  const out = new Map(accounts.map((a) => [a.id, a.opening_paisa]));
  for (const t of txs) if (out.has(t.account_id)) out.set(t.account_id, out.get(t.account_id)! + signed(t));
  return out;
}

export function categoryTotals(
  txs: TxP[],
  o: { from: string; to: string; kind: "income" | "expense"; accountId?: string },
): { categoryId: string | null; total: number; count: number }[] {
  const by = new Map<string | null, { total: number; count: number }>();
  for (const t of txs) {
    if (t.type !== o.kind || !inRange(t, o.from, o.to) || (o.accountId && t.account_id !== o.accountId)) continue;
    for (const l of t.lines?.length ? t.lines : [{ category_id: t.category_id, paisa: t.paisa }]) {
      const cur = by.get(l.category_id) ?? { total: 0, count: 0 };
      by.set(l.category_id, { total: cur.total + l.paisa, count: cur.count + 1 });
    }
  }
  return [...by.entries()].map(([categoryId, v]) => ({ categoryId, ...v })).sort((a, b) => b.total - a.total);
}

export function transactionCount(txs: TxP[], o: { from: string; to: string; kind: "income" | "expense"; accountId?: string }): number {
  // A split paid from several accounts appears once per account, but it is still one transaction.
  return new Set(txs.filter((t) => t.type === o.kind && inRange(t, o.from, o.to) && (!o.accountId || t.account_id === o.accountId)).map((t) => t.id)).size;
}

const bucketOf = (date: string, bucket: Bucket) =>
  bucket === "day" ? date : bucket === "week" ? iso(startOfWeek(parseISO(date), { weekStartsOn: 1 })) : iso(startOfMonth(parseISO(date)));

/** Only buckets that have income or expense appear, oldest first. */
export function cashflow(
  txs: TxP[],
  o: { from: string; to: string; bucket: Bucket; accountId?: string },
): { bucket: string; income: number; expense: number }[] {
  const by = new Map<string, { income: number; expense: number }>();
  for (const t of txs) {
    if ((t.type !== "income" && t.type !== "expense") || !inRange(t, o.from, o.to) || (o.accountId && t.account_id !== o.accountId)) continue;
    const key = bucketOf(t.transaction_date, o.bucket);
    const cur = by.get(key) ?? { income: 0, expense: 0 };
    if (t.type === "income") cur.income += t.paisa;
    else cur.expense += t.paisa;
    by.set(key, cur);
  }
  return [...by.entries()].map(([bucket, v]) => ({ bucket, ...v })).sort((a, b) => (a.bucket < b.bucket ? -1 : 1));
}

export function accountTotals(txs: TxP[], o: { from: string; to: string }): Record<string, { income: number; expense: number }> {
  const out: Record<string, { income: number; expense: number }> = {};
  for (const t of txs) {
    if ((t.type !== "income" && t.type !== "expense") || !inRange(t, o.from, o.to)) continue;
    const cur = (out[t.account_id] ??= { income: 0, expense: 0 });
    if (t.type === "income") cur.income += t.paisa;
    else cur.expense += t.paisa;
  }
  return out;
}

/** `txs` are one account's transactions; one point per day from `from` to `to`. */
export function accountBalanceHistory(openingPaisa: number, txs: TxP[], o: { from: string; to: string }): { day: string; balance: number }[] {
  let running = openingPaisa;
  const daily = new Map<string, number>();
  for (const t of txs) {
    if (t.transaction_date < o.from) running += signed(t);
    else if (t.transaction_date <= o.to) daily.set(t.transaction_date, (daily.get(t.transaction_date) ?? 0) + signed(t));
  }
  const out: { day: string; balance: number }[] = [];
  for (let d = parseISO(o.from); iso(d) <= o.to; d = addDays(d, 1)) {
    running += daily.get(iso(d)) ?? 0;
    out.push({ day: iso(d), balance: running });
  }
  return out;
}

/** Balance of the active accounts at the end of each of the last `months` months, oldest first. */
export function netWorthByMonth(accounts: AccountP[], txs: TxP[], months: number, today: string): { monthEnd: string; balance: number }[] {
  const active = new Set(accounts.filter((a) => a.is_active).map((a) => a.id));
  const opening = accounts.filter((a) => a.is_active).reduce((s, a) => s + a.opening_paisa, 0);
  const rows = txs.filter((t) => active.has(t.account_id));
  const out: { monthEnd: string; balance: number }[] = [];
  for (let i = Math.max(months, 1) - 1; i >= 0; i--) {
    const monthEnd = iso(endOfMonth(subMonths(parseISO(today), i)));
    out.push({ monthEnd, balance: opening + rows.filter((t) => t.transaction_date <= monthEnd).reduce((s, t) => s + signed(t), 0) });
  }
  return out;
}

/** Combined balance of the active accounts at the end of each of the last `days` days (oldest first), for sparklines. */
export function balanceSeries(accounts: AccountP[], txs: TxP[], days: number, endDate: string): { day: string; balance: number }[] {
  const active = new Set(accounts.filter((a) => a.is_active).map((a) => a.id));
  const first = iso(addDays(parseISO(endDate), -(Math.max(days, 1) - 1)));
  let running = accounts.filter((a) => a.is_active).reduce((s, a) => s + a.opening_paisa, 0);
  const daily = new Map<string, number>();
  for (const t of txs) {
    if (!active.has(t.account_id) || t.transaction_date > endDate) continue;
    if (t.transaction_date < first) running += signed(t);
    else daily.set(t.transaction_date, (daily.get(t.transaction_date) ?? 0) + signed(t));
  }
  const out: { day: string; balance: number }[] = [];
  for (let d = parseISO(first); iso(d) <= endDate; d = addDays(d, 1)) {
    running += daily.get(iso(d)) ?? 0;
    out.push({ day: iso(d), balance: running });
  }
  return out;
}
