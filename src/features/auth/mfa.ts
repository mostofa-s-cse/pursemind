import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Where the session stands on two-step sign-in. `needsCode` is true when the user has a verified authenticator app
 * but this session has not entered a code yet (aal1 while aal2 is possible). Read from the session token; no network.
 */
export async function mfaState(supabase: SupabaseClient) {
  const { data } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const current = data?.currentLevel ?? "aal1";
  const next = data?.nextLevel ?? "aal1";
  return { current, enrolled: next === "aal2", needsCode: current === "aal1" && next === "aal2", verified: current === "aal2" };
}
