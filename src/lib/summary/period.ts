import { monthEnd, monthStart, shiftDay, shiftMonth } from "@/lib/dates";

export type SummaryKind = "week" | "month";
export type SummaryPeriod = { kind: SummaryKind; from: string; to: string; prevFrom: string; prevTo: string };

/** Days since the Saturday that starts the Bangladeshi week (Saturday is 0, Friday is 6). */
const daysSinceSaturday = (date: string) => (new Date(`${date}T00:00:00Z`).getUTCDay() + 1) % 7;

/**
 * The most recent period that is over: last week (Saturday to Friday) or last calendar month, with the one before it
 * to compare against. `today` is the Dhaka date, so a summary appears on the first day after the period ends.
 */
export function lastCompletedPeriod(kind: SummaryKind, today: string): SummaryPeriod {
  if (kind === "week") {
    const thisWeek = shiftDay(today, -daysSinceSaturday(today));
    const from = shiftDay(thisWeek, -7);
    return { kind, from, to: shiftDay(thisWeek, -1), prevFrom: shiftDay(from, -7), prevTo: shiftDay(from, -1) };
  }
  const last = shiftMonth(today, -1);
  const before = shiftMonth(today, -2);
  return { kind, from: monthStart(last), to: monthEnd(last), prevFrom: monthStart(before), prevTo: monthEnd(before) };
}
