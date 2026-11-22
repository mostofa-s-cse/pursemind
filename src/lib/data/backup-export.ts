import { amountAad, decryptAmount } from "@/lib/money-crypto";

type Row = Record<string, unknown> & { id: string; user_id: string };

const plain = (table: string, col: string, row: Row, key?: string): number => {
  const blob = row[col];
  if (typeof blob !== "string") throw new Error(`${table}.${col} is not encrypted for row ${row.id}`);
  return decryptAmount(blob, amountAad(table, col, row.id, row.user_id), key) / 100;
};

/**
 * One row of a backup download. The file keeps the plain rupee amounts it always had (it belongs to the user and
 * restores on any install), so amounts are decrypted here. user_id is re-assigned on restore and computed columns
 * are rebuilt by the app, so they are left out.
 */
export function toBackupRow(table: string, row: Row, key?: string): Record<string, unknown> {
  const { user_id: _u, signed_amount: _s, is_settled: _i, ...rest } = row;
  const out: Record<string, unknown> = { ...rest };
  if (table === "accounts") {
    out.opening_balance = plain(table, "opening_balance_enc", row, key);
    delete out.opening_balance_enc;
    delete out.current_balance;
  } else if (table === "transactions" || table === "recurring_transactions" || table === "transaction_splits") {
    out.amount = plain(table, "amount_enc", row, key);
    delete out.amount_enc;
    delete out.split_category_ids;
    delete out.split_account_ids;
  } else if (table === "transfers") {
    out.amount = plain(table, "amount_enc", row, key);
    out.fee = plain(table, "fee_enc", row, key);
    delete out.amount_enc;
    delete out.fee_enc;
  }
  return out;
}
