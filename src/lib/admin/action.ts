import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { getProfile, requireUser } from "@/lib/data/session";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { verifyPassword } from "@/lib/security/reauth";
import type { ActionResult } from "@/types/domain";
import { isAdmin, isSupport } from "./roles";
import { mfaState } from "@/features/auth/mfa";

type Need = "support" | "admin";

/**
 * Common front door for admin server actions: the caller's role is read from the database, a per-admin rate limit
 * applies, and the request IP is captured for the audit trail. Actions answer with a plain error (never a redirect or a
 * 404) so the UI can show it; the database functions enforce the same role checks again.
 */
export async function adminContext(need: Need) {
  const { supabase, user } = await requireUser();
  const profile = await getProfile();
  const allowed = need === "admin" ? isAdmin(profile) : isSupport(profile);
  if (!allowed) return { error: { ok: false, error: "Not allowed" } satisfies ActionResult };
  if (!(await mfaState(supabase)).verified) return { error: { ok: false, error: "Two-step sign-in is required for admin actions." } satisfies ActionResult };

  const limited = await rateLimit("admin", user.id);
  if (!limited.ok) return { error: { ok: false, error: "Too many admin actions. Wait a moment and try again." } satisfies ActionResult };

  return { supabase, user, ip: clientIp(await headers()) };
}

/** Sensitive admin actions ask for the password again. Throttled like sign-in because it is a password check. */
export async function reauthenticate(user: { id: string; email?: string }, password: string): Promise<ActionResult | null> {
  if (!user.email) return { ok: false, error: "Not allowed" };
  const limited = await rateLimit("authAccount", createHash("sha256").update(user.id).digest("hex"));
  if (!limited.ok) return { ok: false, error: "Too many password attempts. Wait a few minutes." };
  return (await verifyPassword(user.email, password)) ? null : { ok: false, error: "Your password is incorrect", fieldErrors: { password: "Your password is incorrect" } };
}

/** Database functions raise readable messages for rule violations; anything else stays generic. */
export function rpcFailure(error: { code?: string; message?: string }): ActionResult {
  const readable = error.code === "42501" || error.code === "22023" || error.code === "P0002";
  return { ok: false, error: readable && error.message ? error.message : "Something went wrong" };
}
