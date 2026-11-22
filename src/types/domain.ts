import type { Database } from "./database";

type Tables = Database["public"]["Tables"];
export type Row<T extends keyof Tables> = Tables[T]["Row"];
export type Insert<T extends keyof Tables> = Tables[T]["Insert"];

export type Profile = Row<"profiles">;
// Money columns are ciphertext in the database. The data layer decrypts them, so these types carry plain rupee numbers
// (`Account.current_balance` is worked out from the opening balance and the transactions, it is not stored).
export type Account = Omit<Row<"accounts">, "opening_balance" | "current_balance" | "opening_balance_enc"> & { opening_balance: number; current_balance: number };
export type Category = Row<"categories">;
export type Transaction = Omit<Row<"transactions">, "amount" | "amount_enc"> & { amount: number };
export type Transfer = Omit<Row<"transfers">, "amount" | "fee" | "amount_enc" | "fee_enc"> & { amount: number; fee: number };
export type Budget = Row<"budgets">;
export type SavingsGoal = Row<"savings_goals">;
export type GoalContribution = Row<"goal_contributions">;
export type Debt = Row<"debts">;
export type DebtPayment = Row<"debt_payments">;
export type RecurringTransaction = Omit<Row<"recurring_transactions">, "amount" | "amount_enc"> & { amount: number };
export type Notification = Row<"notifications">;
export type FinancialInsight = Row<"financial_insights">;

export const ACCOUNT_TYPES = ["cash", "bank", "mobile_wallet", "savings", "other"] as const;
export const PROVIDERS = ["bkash", "nagad", "rocket", "upay", "other"] as const;
export const TRANSACTION_TYPES = ["income", "expense", "transfer", "adjustment"] as const;

export type AccountType = (typeof ACCOUNT_TYPES)[number];
export type Provider = (typeof PROVIDERS)[number];
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

type CategoryRef = Pick<Category, "id" | "name" | "name_bn" | "color" | "icon">;

export type TransactionSplitLine = {
  id: string;
  category_id: string | null;
  /** Account this line was paid from; null on lines saved before per-line accounts (they use the transaction's account). */
  account_id: string | null;
  amount: number;
  category: CategoryRef | null;
  account: { id: string; name: string } | null;
};

export type TransactionWithRefs = Transaction & {
  account: Pick<Account, "id" | "name" | "color" | "icon"> | null;
  category: CategoryRef | null;
  splits: TransactionSplitLine[];
};

/** Result shape for every server action. */
export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };
