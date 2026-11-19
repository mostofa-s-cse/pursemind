import { amountAad, decryptAmount } from "@/lib/money-crypto";

type Owned = { id: string; user_id: string };

function paisaOf(table: string, column: string, row: Owned & Record<string, unknown>, key?: string): number {
  const blob = row[column];
  if (typeof blob !== "string") throw new Error(`${table}.${column} is not encrypted for row ${row.id}`);
  return decryptAmount(blob, amountAad(table, column, row.id, row.user_id), key);
}

type SplitRow = Owned & { amount_enc: string | null; position: number; category_id: string | null };

/** The row with `amount` as a rupee number again, and no ciphertext. Pages and components keep working with plain numbers. */
export function plainTransaction<T extends Owned & { amount_enc: string | null; splits?: SplitRow[] | null }>(row: T, key?: string) {
  const { amount_enc: _e, splits, ...rest } = row;
  const lines = [...(splits ?? [])]
    .sort((a, b) => a.position - b.position)
    .map((l) => {
      const { amount_enc: _a, user_id: _u, position: _p, ...line } = l;
      return { ...line, amount: paisaOf("transaction_splits", "amount_enc", l, key) / 100 };
    });
  return { ...rest, splits: lines, amount: paisaOf("transactions", "amount_enc", row, key) / 100 };
}

export function plainRecurring<T extends Owned & { amount_enc: string | null }>(row: T, key?: string) {
  const { amount_enc: _e, ...rest } = row;
  return { ...rest, amount: paisaOf("recurring_transactions", "amount_enc", row, key) / 100 };
}

export function plainTransfer<T extends Owned & { amount_enc: string | null; fee_enc: string | null }>(row: T, key?: string) {
  const { amount_enc: _e, fee_enc: _f, ...rest } = row;
  return { ...rest, amount: paisaOf("transfers", "amount_enc", row, key) / 100, fee: paisaOf("transfers", "fee_enc", row, key) / 100 };
}
