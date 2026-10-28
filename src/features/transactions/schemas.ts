import { z } from "zod";
import { isoDate, moneyInput, optionalText, optionalUuid } from "@/lib/validation";

export const transactionSchema = z.object({
  type: z.enum(["income", "expense", "adjustment"]),
  accountId: z.uuid("validation.accountRequired"),
  amount: moneyInput,
  categoryId: optionalUuid,
  description: optionalText(200),
  date: isoDate,
  notes: optionalText(1000),
  receiptPath: optionalText(300),
  isOutflow: z.boolean().optional().default(false),
});

export type TransactionFormInput = z.input<typeof transactionSchema>;
export type TransactionValues = z.output<typeof transactionSchema>;
