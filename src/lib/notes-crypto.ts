import { hkdfSync } from "node:crypto";
import { env } from "@/lib/env";
import { decryptSecret, encryptSecret, isMasterKey } from "@/lib/secrets";
import { requireDataKey } from "@/lib/money-crypto";

/**
 * Note titles and bodies are stored as AES-256-GCM ciphertext (same scheme as src/lib/secrets.ts). The key is derived
 * from DATA_ENCRYPTION_KEY with HKDF under its own label, so notes need no new env variable and never share a key with
 * the amounts or the admin secrets. Column, row id and owner are bound in as additional authenticated data, so a
 * ciphertext cannot be moved to another row or user. Failures throw: a wrong key or a damaged value must never show up
 * as an empty note that autosave could then write over.
 */
export class NoteDecryptError extends Error {
  constructor(message = "Could not decrypt a note") {
    super(message);
    this.name = "NoteDecryptError";
  }
}

export const notesAad = (column: "title_enc" | "body_enc", rowId: string, userId: string): string => `note:${column}:${rowId}:${userId}`;

/** The key notes are encrypted with, derived from the data key (32 random bytes as base64). */
export function deriveNotesKey(dataKey: string): string {
  if (!isMasterKey(dataKey)) throw new Error("DATA_ENCRYPTION_KEY must be 32 random bytes, base64 encoded");
  return Buffer.from(hkdfSync("sha256", Buffer.from(dataKey, "base64"), Buffer.alloc(0), "pursemind notes v1", 32)).toString("base64");
}

const notesKey = (dataKey?: string) => deriveNotesKey(requireDataKey(dataKey === undefined ? env().DATA_ENCRYPTION_KEY : dataKey));

/** Every plaintext starts with this tag, so an empty note still has a ciphertext body and a blob of another kind is refused. */
const TAG = "n:";

export function encryptNoteText(text: string, aad: string, dataKey?: string): string {
  return encryptSecret(TAG + text, aad, notesKey(dataKey));
}

export function decryptNoteText(blob: string, aad: string, dataKey?: string): string {
  const plain = decryptSecret(blob, aad, notesKey(dataKey));
  if (plain === null || !plain.startsWith(TAG)) throw new NoteDecryptError();
  return plain.slice(TAG.length);
}
