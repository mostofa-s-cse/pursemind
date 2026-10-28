import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  endOfYear,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths,
} from "date-fns";
import { intlLocale } from "@/lib/money";

export const APP_TZ = "Asia/Dhaka";
const WEEK_STARTS_ON = 6; // Saturday, the Bangladeshi week

/** Today's date (YYYY-MM-DD) in Dhaka, regardless of the server timezone. */
export function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TZ }).format(new Date());
}

const iso = (d: Date) => format(d, "yyyy-MM-dd");
const at = (isoDate: string) => parseISO(isoDate);

export const PERIODS = ["today", "week", "month", "last_month", "year", "custom"] as const;
export type Period = (typeof PERIODS)[number];

export type DateRange = { from: string; to: string };

export function resolveRange(period: Period, custom?: Partial<DateRange>): DateRange {
  const now = at(today());
  switch (period) {
    case "today":
      return { from: iso(now), to: iso(now) };
    case "week":
      return {
        from: iso(startOfWeek(now, { weekStartsOn: WEEK_STARTS_ON })),
        to: iso(endOfWeek(now, { weekStartsOn: WEEK_STARTS_ON })),
      };
    case "last_month": {
      const prev = subMonths(now, 1);
      return { from: iso(startOfMonth(prev)), to: iso(endOfMonth(prev)) };
    }
    case "year":
      return { from: iso(startOfYear(now)), to: iso(endOfYear(now)) };
    case "custom":
      if (custom?.from && custom?.to) {
        return custom.from <= custom.to
          ? { from: custom.from, to: custom.to }
          : { from: custom.to, to: custom.from };
      }
      return { from: iso(startOfMonth(now)), to: iso(endOfMonth(now)) };
    case "month":
    default:
      return { from: iso(startOfMonth(now)), to: iso(endOfMonth(now)) };
  }
}

export const parsePeriod = (value: string | undefined): Period =>
  (PERIODS as readonly string[]).includes(value ?? "") ? (value as Period) : "month";

export const monthStart = (d: string = today()): string => iso(startOfMonth(at(d)));
export const monthEnd = (d: string = today()): string => iso(endOfMonth(at(d)));
export const shiftMonth = (d: string, delta: number): string => iso(addMonths(at(d), delta));
export const shiftDay = (d: string, delta: number): string => iso(addDays(at(d), delta));
export const daysInclusive = (from: string, to: string): number =>
  Math.round((at(to).getTime() - at(from).getTime()) / 86_400_000) + 1;

export function formatDate(d: string | Date, locale = "en", style: "short" | "medium" | "long" = "medium"): string {
  const date = typeof d === "string" ? at(d.slice(0, 10)) : d;
  const opts: Record<typeof style, Intl.DateTimeFormatOptions> = {
    short: { day: "numeric", month: "short" },
    medium: { day: "numeric", month: "short", year: "numeric" },
    long: { weekday: "long", day: "numeric", month: "long", year: "numeric" },
  };
  return new Intl.DateTimeFormat(intlLocale(locale), opts[style]).format(date);
}

export const formatMonth = (d: string, locale = "en"): string =>
  new Intl.DateTimeFormat(intlLocale(locale), { month: "long", year: "numeric" }).format(at(d.slice(0, 10)));

export const formatMonthShort = (d: string, locale = "en"): string =>
  new Intl.DateTimeFormat(intlLocale(locale), { month: "short" }).format(at(d.slice(0, 10)));
