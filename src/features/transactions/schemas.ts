import { z } from "zod";
import { toPaisa } from "@/lib/money";
import { isoDate, moneyInput, optionalText, optionalUuid } from "@/lib/validation";

export const transactionSchema = z
  .object({
    type: z.enum(["income", "expense", "adjustment"]),
    accountId: z.uuid("validation.accountRequired"),
    amount: moneyInput,
    categoryId: optionalUuid,
    description: optionalText(200),
    date: isoDate,
    notes: optionalText(1000),
    receiptPath: optionalText(300),
    isOutflow: z.boolean().optional().default(false),
    /** Client-generated per dialog open; makes retries and double-clicks idempotent. */
    requestId: z.uuid().optional(),
    splits: z.array(z.object({ categoryId: z.uuid(), accountId: z.uuid("validation.accountRequired"), amount: moneyInput })).min(2).max(20).optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.splits) return;
    const fail = (message: string) => ctx.addIssue({ code: "custom", path: ["splits"], message });
    if (v.type !== "expense") fail("validation.categoryMismatch");
    else if (new Set(v.splits.map((s) => s.categoryId)).size !== v.splits.length) fail("validation.splitsDuplicate");
    else if (v.splits.reduce((sum, s) => sum + toPaisa(s.amount), 0) !== toPaisa(v.amount)) fail("validation.splitsMismatch");
  });

export type TransactionFormInput = z.input<typeof transactionSchema>;
export type TransactionValues = z.output<typeof transactionSchema>;
