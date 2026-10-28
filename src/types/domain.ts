import type { Database } from "./database";

type Tables = Database["public"]["Tables"];
export type Row<T extends keyof Tables> = Tables[T]["Row"];
export type Insert<T extends keyof Tables> = Tables[T]["Insert"];

export type Profile = Row<"profiles">;
export type Account = Row<"accounts">;
export type Category = Row<"categories">;
export type Transaction = Row<"transactions">;
export type Transfer = Row<"transfers">;
export type Budget = Row<"budgets">;
export type SavingsGoal = Row<"savings_goals">;
export type GoalContribution = Row<"goal_contributions">;
export type Debt = Row<"debts">;
export type DebtPayment = Row<"debt_payments">;
export type RecurringTransaction = Row<"recurring_transactions">;
export type Notification = Row<"notifications">;
export type FinancialInsight = Row<"financial_insights">;

export const ACCOUNT_TYPES = ["cash", "bank", "mobile_wallet", "savings", "other"] as const;
export const PROVIDERS = ["bkash", "nagad", "rocket", "upay", "other"] as const;
export const TRANSACTION_TYPES = ["income", "expense", "transfer", "adjustment"] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type Provider = (typeof PROVIDERS)[number];
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export type TransactionWithRefs = Transaction & {
  account: Pick<Account, "id" | "name" | "color" | "icon"> | null;
  category: Pick<Category, "id" | "name" | "name_bn" | "color" | "icon"> | null;
};

/** Result shape for every server action. */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
