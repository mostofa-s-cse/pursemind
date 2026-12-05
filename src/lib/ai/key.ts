import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { env, secretsKeys } from "@/lib/env";
import { decryptSecret } from "@/lib/secrets";
import { requireUser } from "@/lib/data/session";

// The stored name is bound into the ciphertext, so it keeps its original value even though the key is a Gemini key.
const NAME = "anthropic_api_key";
const TTL_MS = 30_000;
let cache: { at: number; value: string | undefined } | null = null;

/**
 * The AI key in force: the one an admin stored (decrypted here, in memory only) wins over GEMINI_API_KEY in the
 * environment. Cached for a short time; `forgetAiKey()` makes this instance pick up a change at once. A stored key
 * that cannot be decrypted (no usable encryption key) is ignored and the environment key is used.
 * Never log or return the value.
 */
export async function getAiKey(supabase?: Pick<SupabaseClient, "rpc">): Promise<string | undefined> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  let value = env().GEMINI_API_KEY ?? env().ANTHROPIC_API_KEY;
  const masters = secretsKeys();
  if (masters.length) {
    const db = supabase ?? (await requireUser()).supabase;
    const { data, error } = await db.rpc("get_secret_cipher", { p_name: NAME });
    if (!error && typeof data === "string") {
      const plain = masters.map((m) => decryptSecret(data, NAME, m)).find((p) => p !== null) ?? null;
      if (plain) value = plain;
      else console.error("[ai] the stored key could not be decrypted; using the environment key");
    }
  }
  cache = { at: Date.now(), value };
  return value;
}

export function forgetAiKey() {
  cache = null;
}
