import { amountAad, encryptAmount } from "@/lib/money-crypto";
import { toPaisa } from "@/lib/money";

/** Ciphertext for a rupee amount, bound to its row and owner. The row id must exist before the insert, so generate it first. */
export const sealAmount = (table: string, column: string, rowId: string, userId: string, rupees: number, key?: string): string =>
  encryptAmount(toPaisa(rupees), amountAad(table, column, rowId, userId), key);
