import { amountAad, decryptAmount } from "@/lib/money-crypto";

type Owned = { id: string; user_id: string };

function paisaOf(table: string, column: string, row: Owned & Record<string, unknown>, key?: string): number {
  const blob = row[column];
  if (typeof blob !== "string") throw new Error(`${table}.${column} is not encrypted for row ${row.id}`);
  return decryptAmount(blob, amountAad(table, column, row.id, row.user_id), key);
}

/** The row with `amount` as a rupee number again, and no ciphertext. Pages and components keep working with plain numbers. */
export function plainTransaction<T extends Owned & { amount: number | null; amount_enc: string | null }>(row: T, key?: string) {
  const { amount_enc: _e, amount: _a, ...rest } = row;
  return { ...rest, amount: paisaOf("transactions", "amount_enc", row, key) / 100 };
}

export function plainRecurring<T extends Owned & { amount: number | null; amount_enc: string | null }>(row: T, key?: string) {
  const { amount_enc: _e, amount: _a, ...rest } = row;
  return { ...rest, amount: paisaOf("recurring_transactions", "amount_enc", row, key) / 100 };
}

export function plainTransfer<T extends Owned & { amount: number | null; fee: number | null; amount_enc: string | null; fee_enc: string | null }>(row: T, key?: string) {
  const { amount_enc: _e, fee_enc: _f, amount: _a, fee: _fee, ...rest } = row;
  return { ...rest, amount: paisaOf("transfers", "amount_enc", row, key) / 100, fee: paisaOf("transfers", "fee_enc", row, key) / 100 };
}
