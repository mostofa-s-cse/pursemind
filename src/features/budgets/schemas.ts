import { z } from "zod";
import { moneyInput } from "@/lib/validation";

export const budgetSchema = z.object({
  categoryId: z.uuid("validation.categoryRequired"),
  month: z.string().regex(/^\d{4}-\d{2}-01$/),
  amount: moneyInput,
});

export type BudgetFormInput = z.input<typeof budgetSchema>;
export type BudgetValues = z.output<typeof budgetSchema>;
