import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/env";

/**
 * Re-checks someone's password for a sensitive action. Uses a throwaway client so the caller's real session is
 * untouched, and ends only the session that check created: `signOut()` defaults to the global scope, which would
 * revoke every session of the user, including the one making the request.
 */
export async function verifyPassword(email: string, password: string): Promise<boolean> {
  const verifier = createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error } = await verifier.auth.signInWithPassword({ email, password });
  if (error) return false;
  await verifier.auth.signOut({ scope: "local" });
  return true;
}
