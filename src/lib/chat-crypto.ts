import { hkdfSync } from "node:crypto";
import { env } from "@/lib/env";
import { decryptSecret, encryptSecret, isMasterKey } from "@/lib/secrets";
import { requireDataKey } from "@/lib/money-crypto";

/**
 * AI chat titles and messages are stored as AES-256-GCM ciphertext (same scheme as src/lib/secrets.ts), because the
 * answers quote balances and transactions. The key is derived from DATA_ENCRYPTION_KEY with HKDF under its own label,
 * so chats need no new env variable and share a key with neither the amounts nor the notes. Column, row id and owner
 * are bound in as additional authenticated data: a ciphertext cannot be moved to another row or user. Failures throw.
 */
export class ChatDecryptError extends Error {
  constructor(message = "Could not decrypt a chat") {
    super(message);
    this.name = "ChatDecryptError";
  }
}

export type ChatColumn = "title_enc" | "content_enc";

export const chatAad = (column: ChatColumn, rowId: string, userId: string): string => `aichat:${column}:${rowId}:${userId}`;

export function deriveChatKey(dataKey: string): string {
  if (!isMasterKey(dataKey)) throw new Error("DATA_ENCRYPTION_KEY must be 32 random bytes, base64 encoded");
  return Buffer.from(hkdfSync("sha256", Buffer.from(dataKey, "base64"), Buffer.alloc(0), "pursemind ai chat v1", 32)).toString("base64");
}

const chatKey = (dataKey?: string) => deriveChatKey(requireDataKey(dataKey === undefined ? env().DATA_ENCRYPTION_KEY : dataKey));

const TAG = "c:";

export function encryptChatText(text: string, aad: string, dataKey?: string): string {
  return encryptSecret(TAG + text, aad, chatKey(dataKey));
}

export function decryptChatText(blob: string, aad: string, dataKey?: string): string {
  const plain = decryptSecret(blob, aad, chatKey(dataKey));
  if (plain === null || !plain.startsWith(TAG)) throw new ChatDecryptError();
  return plain.slice(TAG.length);
}
