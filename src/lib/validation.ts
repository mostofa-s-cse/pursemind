import { z } from "zod";
import { normalizeNumberInput } from "@/lib/money";
import { isRealDate } from "@/lib/schemas/common";

// Error messages are i18n keys in the `finance` namespace (validation.*).

/** Positive money amount with at most 2 decimals; accepts Bangla digits. Output is a number. */
export const moneyInput = z
  .string("validation.amountRequired")
  .transform(normalizeNumberInput)
  .pipe(
    z
      .string()
      .regex(/^\d{1,14}(\.\d{1,2})?$/, "validation.amountInvalid")
      .transform(Number)
      .refine((n) => n > 0, "validation.amountPositive"),
  );

/** Money amount that may be zero (balances, fees). */
export const moneyInputOrZero = z
  .string("validation.amountRequired")
  .transform((s) => normalizeNumberInput(s) || "0")
  .pipe(z.string().regex(/^-?\d{1,14}(\.\d{1,2})?$/, "validation.amountInvalid").transform(Number));

export const nonNegativeMoney = moneyInputOrZero.refine((n) => n >= 0, "validation.amountInvalid");

export const isoDate = z.string("validation.dateRequired").refine(isRealDate, "validation.dateRequired");

export const optionalUuid = z
  .union([z.uuid(), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v ? v : null));

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "validation.tooLong")
    .optional()
    .transform((v) => (v ? v : null));

/** Flatten a ZodError into { field: messageKey } for forms. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}
