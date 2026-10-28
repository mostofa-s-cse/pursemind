import { z } from "zod";
import { isoDate, moneyInput, optionalUuid } from "@/lib/validation";

export const recurringSchema = z.object({
  type: z.enum(["income", "expense"]),
  accountId: z.uuid("validation.accountRequired"),
  categoryId: optionalUuid,
  amount: moneyInput,
  description: z.string().trim().min(1, "validation.nameRequired").max(120, "validation.tooLong"),
  frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
  startDate: isoDate,
  endDate: z
    .union([isoDate, z.literal(""), z.null()])
    .optional()
    .transform((v) => (v ? v : null)),
  remindDaysBefore: z.coerce.number().int().min(0).max(30).default(2),
});

export type RecurringFormInput = z.input<typeof recurringSchema>;
export type RecurringValues = z.output<typeof recurringSchema>;
