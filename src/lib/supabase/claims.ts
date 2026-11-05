import type { SupabaseClient } from "@supabase/supabase-js";

/** The parts of the signed-in user the app reads (id, email, how they signed in). */
export type AuthUser = { id: string; email?: string | undefined; app_metadata: Record<string, unknown>; user_metadata: Record<string, unknown> };

/** The user described by verified token claims, or null when the claims have no subject. */
export function userFromClaims(c: Record<string, unknown>): AuthUser | null {
  if (typeof c.sub !== "string" || c.sub === "") return null;
  return {
    id: c.sub,
    email: typeof c.email === "string" ? c.email : undefined,
    app_metadata: (c.app_metadata as Record<string, unknown> | undefined) ?? {},
    user_metadata: (c.user_metadata as Record<string, unknown> | undefined) ?? {},
  };
}

/** A token "issued in the future" (a clock stepped back, a skewed host) is rejected by PostgREST on every query. */
export const isFutureClaim = (c: Record<string, unknown>, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 30): boolean =>
  typeof c.iat === "number" && c.iat > nowSec + toleranceSec;

/**
 * The signed-in user, verified without a trip to the auth server: the access token's signature is checked against the
 * project's public keys (cached in memory), and the session is refreshed first if the token has expired. Falls back to
 * asking the auth server only when the project still signs tokens with a shared secret. What this does not see is a
 * ban or sign-out that happened since the token was issued: it lasts until the token expires (the JWT expiry set in
 * Supabase Auth settings). Admin and support actions are checked against the database on every call anyway.
 */
export async function getAuthUser(supabase: SupabaseClient): Promise<{ user: AuthUser | null; claims: Record<string, unknown> | null }> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims) return { user: null, claims: null };
  const claims = data.claims as unknown as Record<string, unknown>;
  return { user: userFromClaims(claims), claims };
}
