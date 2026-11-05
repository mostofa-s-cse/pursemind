import { createHash } from "node:crypto";
import { addDays, addMonths, addYears, format, parseISO } from "date-fns";

export type Rule = {
  id: string;
  frequency: string;
  interval_count: number;
  next_run_date: string;
  end_date: string | null;
  is_active: boolean;
};

const iso = (d: Date) => format(d, "yyyy-MM-dd");

function step(date: string, frequency: string, n: number): string {
  const d = parseISO(date);
  if (frequency === "daily") return iso(addDays(d, n));
  if (frequency === "weekly") return iso(addDays(d, 7 * n));
  if (frequency === "monthly") return iso(addMonths(d, n)); // clamps to month end, like Postgres: Jan 31 + 1 month = Feb 28
  return iso(addYears(d, n));
}

/**
 * Which dates of a recurring rule are due by `today`, where its schedule moves next, and whether it is still active.
 * This is the old process_recurring_for SQL function: it catches up every missed occurrence and stops at end_date.
 */
export function planRecurring(rule: Rule, today: string): { dates: string[]; nextRunDate: string; isActive: boolean } {
  if (!rule.is_active) return { dates: [], nextRunDate: rule.next_run_date, isActive: false };
  const dates: string[] = [];
  let next = rule.next_run_date;
  while (next <= today && (rule.end_date === null || next <= rule.end_date)) {
    dates.push(next);
    next = step(next, rule.frequency, rule.interval_count);
  }
  return { dates, nextRunDate: next, isActive: rule.end_date === null || next <= rule.end_date };
}

/**
 * The transaction id for one occurrence: a UUIDv5-style hash of the rule and the date. If a run is retried or the web
 * app and the worker run at once, both produce the same id and the database keeps one row.
 */
export function occurrenceId(ruleId: string, date: string): string {
  const h = createHash("sha1").update(`recurring:${ruleId}:${date}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50;
  h[8] = (h[8] & 0x3f) | 0x80;
  const x = h.subarray(0, 16).toString("hex");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
