import { z } from "zod";
import { isoDate, moneyInput, nonNegativeMoney, optionalText } from "@/lib/validation";

export const transferSchema = z
  .object({
    fromAccountId: z.uuid("validation.accountRequired"),
    toAccountId: z.uuid("validation.accountRequired"),
    amount: moneyInput,
    fee: nonNegativeMoney,
    date: isoDate,
    description: optionalText(200),
    requestId: z.uuid().optional(),
  })
  .refine((v) => v.fromAccountId !== v.toAccountId, { path: ["toAccountId"], message: "validation.sameAccount" });

export type TransferFormInput = z.input<typeof transferSchema>;
export type TransferValues = z.output<typeof transferSchema>;
