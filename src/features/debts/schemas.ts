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
