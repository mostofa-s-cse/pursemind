import { amountAad, decryptAmount } from "@/lib/money-crypto";

type Owned = { id: string; user_id: string };

/** Adds `paisa`, the decrypted amount, to each row. Throws on a row that has no ciphertext or cannot be decrypted. */
export function decryptRows<T extends Owned & Record<string, unknown>>(
  table: string,
  column: string,
  rows: T[],
  key?: string,
): (T & { paisa: number })[] {
  return rows.map((row) => {
    const blob = row[column];
    if (typeof blob !== "string") throw new Error(`${table}.${column} is not encrypted for row ${row.id}`);
    return { ...row, paisa: decryptAmount(blob, amountAad(table, column, row.id, row.user_id), key) };
  });
}

type TxRow = Owned & { type: string; is_outflow: boolean; amount_enc: string };

/** The amount with its effect on the account: income +, expense -, transfer and adjustment legs by direction. */
export function signedPaisa(row: TxRow, key?: string): number {
  const [{ paisa }] = decryptRows("transactions", "amount_enc", [row], key);
  if (row.type === "income") return paisa;
  if (row.type === "expense") return -paisa;
  return row.is_outflow ? -paisa : paisa;
}
