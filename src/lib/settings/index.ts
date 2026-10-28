import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";
import { DEFAULT_SETTINGS, parsePublicSettings, type PublicSettings } from "./schema";

/**
 * Reads the non-secret effective settings. Cached in memory for a short time (every request may ask), and
 * deliberately cookie-less so one cached value is safe to share between users. If the database can't be reached
 * the last known value (or the defaults) is used: a settings outage must not take the app down.
 * Works in the web app, the proxy and the worker (no request context needed).
 */
const TTL_MS = 30_000;
let cache: { at: number; value: PublicSettings } | null = null;
let inflight: Promise<PublicSettings> | null = null;
let client: ReturnType<typeof createClient> | null = null;

async function load(): Promise<PublicSettings> {
  client ??= createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { data, error } = await client.rpc("public_settings");
  if (error) throw error;
  return parsePublicSettings(data);
}

export async function getSettings(): Promise<PublicSettings> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) return cache.value;
  inflight ??= load()
    .then((value) => {
      cache = { at: Date.now(), value };
      return value;
    })
    .catch((error) => {
      console.error("[settings] could not load, using", cache ? "last known value" : "defaults", error?.message ?? error);
      // Back off for a few seconds instead of retrying on every request while the database is down.
      cache = { at: Date.now() - TTL_MS + 5_000, value: cache?.value ?? DEFAULT_SETTINGS };
      return cache.value;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Call after saving a setting so this instance shows the change at once (others pick it up within the TTL). */
export function invalidateSettings() {
  cache = null;
}

export * from "./schema";
