import { z } from "zod";
import { isoDate, moneyInput, optionalText, optionalUuid } from "@/lib/validation";

export const debtSchema = z.object({
  personName: z.string().trim().min(1, "validation.nameRequired").max(80, "validation.tooLong"),
  direction: z.enum(["lent", "borrowed"]),
  principal: moneyInput,
  dueDate: z
    .union([isoDate, z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  notes: optionalText(500),
  // Only used when creating: the account the money leaves (lent) or enters (borrowed). Empty = no balance change.
  accountId: optionalUuid,
});

/** The add dialog: pick or type a person, then what happened. */
export const entrySchema = debtSchema.omit({ direction: true, principal: true }).extend({
  kind: z.enum(["gave", "took", "recv", "paid"]),
  amount: moneyInput,
  date: isoDate,
});

/** A repayment from or to a person, split over their open loans. */
export const personPaymentSchema = z.object({
  personName: debtSchema.shape.personName,
  kind: z.enum(["recv", "paid"]),
  amount: moneyInput,
  accountId: optionalUuid,
  date: isoDate,
});

export const paymentSchema = z.object({
  debtId: z.uuid(),
  amount: moneyInput,
  accountId: optionalUuid,
  date: isoDate,
});

export type DebtFormInput = z.input<typeof debtSchema>;
export type DebtValues = z.output<typeof debtSchema>;
export type PaymentFormInput = z.input<typeof paymentSchema>;
export type PaymentValues = z.output<typeof paymentSchema>;
export type EntryFormInput = z.input<typeof entrySchema>;
export type EntryValues = z.output<typeof entrySchema>;
