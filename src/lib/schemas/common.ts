import { z } from "zod";

/** Primitive schemas shared by actions, routes, pages and the worker. Every external input goes through one of these. */

export const idSchema = z.uuid();
export const nullableIdSchema = z.union([z.uuid(), z.null(), z.undefined()]).transform((v) => v ?? null);
export const booleanSchema = z.boolean();

/** True for YYYY-MM-DD strings that are real calendar dates (rejects 2026-02-31). */
export const isRealDate = (s: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
};

export const isoDateSchema = z.string().refine(isRealDate);

/** YYYY-MM */
export const monthSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
/** First day of a month, as stored in budgets.month */
export const monthStartSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])-01$/);

export const localeSchema = z.enum(["en", "bn"]);

/** Same-origin relative path only: blocks open redirects such as //evil.com or https://evil.com. */
export const safePathSchema = z
  .string()
  .max(300)
  .refine((p) => p.startsWith("/") && !p.startsWith("//") && !p.includes("\\") && !/[\u0000-\u001f]/.test(p));

/** Receipt object path inside the private bucket: <user uuid>/<uuid>.<ext> */
export const receiptPathSchema = z
  .string()
  .regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z0-9]{1,5}$/i);

/** Reads one string from raw URL params: first value when repeated, undefined when missing. */
export const firstOf = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
