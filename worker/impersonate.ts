import { createClient, type SupabaseClient, type User } from "@supabase/supabase-js";
import type { Database } from "../src/types/database";
import type { WorkerEnv } from "./env";

export type UserSession = { client: SupabaseClient<Database>; user: User; revoke: () => Promise<void> };

/**
 * Obtain a client that is authenticated as `userId`, so row level security applies exactly as it does for
 * that user in the app. Uses the admin API to mint a one-off sign-in for the user's email, exchanges it for a
 * session, and revokes the session afterwards. The access token lives only in this process's memory.
 */
export async function actAsUser(admin: SupabaseClient, env: WorkerEnv, userId: string): Promise<UserSession> {
  const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
  const { data: found, error: findError } = await admin.auth.admin.getUserById(userId);
  if (findError || !found.user?.email) throw new Error("job owner not found");

  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email: found.user.email });
  if (linkError || !link.properties?.hashed_token) throw new Error("could not mint a session for the job owner");

  const anon = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, opts);
  const { data: verified, error: verifyError } = await anon.auth.verifyOtp({ token_hash: link.properties.hashed_token, type: "magiclink" });
  if (verifyError || !verified.session || !verified.user) throw new Error("could not start a session for the job owner");

  const token = verified.session.access_token;
  const client = createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    ...opts,
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  // Sanity check: the minted identity must be the job's owner. If not, don't leave a live session behind.
  if (verified.user.id !== userId) {
    await admin.auth.admin.signOut(token, "local").catch(() => undefined);
    throw new Error("minted session does not belong to the job owner");
  }

  return {
    client,
    user: verified.user,
    revoke: async () => {
      await admin.auth.admin.signOut(token, "local").catch(() => undefined);
    },
  };
}
