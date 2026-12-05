import { z } from "zod";
import { PERIODS } from "@/lib/dates";
import { idSchema, isoDateSchema, monthSchema, safePathSchema } from "./common";
import { pageParams } from "./pagination";

/**
 * Page search params. Each field falls back independently (`.catch`), so one malformed value is ignored
 * instead of discarding the whole query string, and nothing unvalidated reaches a query.
 */
const opt = <T extends z.ZodType>(schema: T) => schema.optional().catch(undefined);

export const periodSearchSchema = z.object({
  period: z.enum(PERIODS).catch("month"),
  from: opt(isoDateSchema),
  to: opt(isoDateSchema),
});

export const transactionsSearchSchema = z.object({
  q: opt(z.string().trim().min(1).max(100)),
  account: opt(idSchema),
  category: opt(idSchema),
  type: opt(z.enum(["income", "expense", "transfer", "adjustment"])),
  from: opt(isoDateSchema),
  to: opt(isoDateSchema),
  sort: z.enum(["date", "amount"]).catch("date"),
  dir: z.enum(["asc", "desc"]).catch("desc"),
  after: opt(z.string().max(600)),
  ...pageParams,
});

export const transfersSearchSchema = z.object({
  q: opt(z.string().trim().min(1).max(100)),
  account: opt(idSchema),
  from: opt(isoDateSchema),
  to: opt(isoDateSchema),
  ...pageParams,
});

export const todosSearchSchema = z.object({ show: z.enum(["open", "done", "all"]).catch("open") });

export const aiSearchSchema = z.object({ summary: z.enum(["week", "month"]).catch("week") });

export const budgetsSearchSchema = z.object({ month: opt(monthSchema) });
export const calendarSearchSchema = z.object({ month: opt(monthSchema), day: opt(isoDateSchema) });

export const notesSearchSchema = z.object({
  folder: opt(z.union([idSchema, z.literal("none")])),
  note: opt(idSchema),
  q: opt(z.string().trim().min(1).max(100)),
  view: opt(z.enum(["trash"])),
});

export const REPORT_VIEWS = ["daily", "weekly", "monthly", "yearly", "categories", "accounts", "savings", "networth"] as const;
export const reportsSearchSchema = periodSearchSchema.extend({ view: z.enum(REPORT_VIEWS).catch("monthly") });

export const loginSearchSchema = z.object({ next: opt(safePathSchema), link: opt(z.enum(["invalid"])), deleted: opt(z.enum(["1"])), confirmed: opt(z.enum(["1"])) });

/** Next gives string | string[] per key; take the first value and validate. */
export function parseSearch<S extends z.ZodType>(schema: S, raw: Record<string, string | string[] | undefined>): z.output<S> {
  const flat = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return schema.parse(flat);
}
