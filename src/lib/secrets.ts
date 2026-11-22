import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

/**
 * Secrets an admin types into the app (the AI key) are stored as AES-256-GCM ciphertext. The master key lives only in
 * the server environment (SECRETS_ENCRYPTION_KEY), so a copy of the database alone reveals nothing. The secret's name
 * is bound in as additional authenticated data: a ciphertext cannot be moved under another name.
 * Format: v1.<iv>.<tag>.<ciphertext>, each part base64url.
 */
const VERSION = "v1";

/** 32 random bytes as base64; this is what SECRETS_ENCRYPTION_KEY must hold (`openssl rand -base64 32`). */
export const isMasterKey = (raw: string) => /^[A-Za-z0-9+/_-]+={0,2}$/.test(raw) && Buffer.from(raw, "base64").length === 32;

/**
 * The key for admin-entered secrets when SECRETS_ENCRYPTION_KEY is not set: derived from DATA_ENCRYPTION_KEY with HKDF,
 * under its own label, so the two uses never share a key and a secret needs no extra setup in production.
 */
export function deriveSecretsKey(dataKey: string): string {
  if (!isMasterKey(dataKey)) throw new Error("DATA_ENCRYPTION_KEY must be 32 random bytes, base64 encoded");
  return Buffer.from(hkdfSync("sha256", Buffer.from(dataKey, "base64"), Buffer.alloc(0), "pursemind admin secrets v1", 32)).toString("base64");
}

const keyBytes = (raw: string) => {
  if (!isMasterKey(raw)) throw new Error("SECRETS_ENCRYPTION_KEY must be 32 random bytes, base64 encoded");
  return Buffer.from(raw, "base64");
};

export function encryptSecret(plain: string, name: string, masterKey: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyBytes(masterKey), iv);
  cipher.setAAD(Buffer.from(name));
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [VERSION, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

/** The plain text, or null when the blob is malformed, was made with another key or name, or was altered. */
export function decryptSecret(blob: string, name: string, masterKey: string): string | null {
  try {
    const [version, iv, tag, data] = blob.split(".");
    if (version !== VERSION || !iv || !tag || !data) return null;
    const decipher = createDecipheriv("aes-256-gcm", keyBytes(masterKey), Buffer.from(iv, "base64url"));
    decipher.setAAD(Buffer.from(name));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
