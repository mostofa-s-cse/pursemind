import { env } from "@/lib/env";
import { decryptSecret, encryptSecret, isMasterKey } from "@/lib/secrets";

/**
 * Money amounts are stored as AES-256-GCM ciphertext (the same scheme as src/lib/secrets.ts, with its own key,
 * DATA_ENCRYPTION_KEY). The plain text inside is the amount as an integer string of paisa, never a float. The row
 * (table, column, id, owner) is bound in as additional authenticated data, so a ciphertext cannot be moved to
 * another row or user. Failures throw: a wrong key or a damaged value must never show up as 0.
 */
export class AmountDecryptError extends Error {
  constructor(message = "Could not decrypt a money amount") {
    super(message);
    this.name = "AmountDecryptError";
  }
}

export const amountAad = (table: string, column: string, rowId: string, userId: string): string =>
  `amt:${table}:${column}:${rowId}:${userId}`;

/** The configured key, or a clear error. Takes the raw value so tests (and the worker) can pass their own. */
export function requireDataKey(raw: string | undefined): string {
  if (!raw || !isMasterKey(raw)) throw new Error("DATA_ENCRYPTION_KEY is missing or is not 32 random bytes, base64 encoded");
  return raw;
}

const dataKey = () => requireDataKey(env().DATA_ENCRYPTION_KEY);

export function encryptAmount(paisa: number, aad: string, key?: string): string {
  if (!Number.isSafeInteger(paisa)) throw new Error("An amount must be whole paisa");
  return encryptSecret(String(paisa), aad, key === undefined ? dataKey() : requireDataKey(key));
}

export function decryptAmount(blob: string, aad: string, key?: string): number {
  const plain = decryptSecret(blob, aad, key === undefined ? dataKey() : requireDataKey(key));
  if (plain === null || !/^-?\d+$/.test(plain)) throw new AmountDecryptError();
  const n = Number(plain);
  if (!Number.isSafeInteger(n)) throw new AmountDecryptError();
  return n;
}
