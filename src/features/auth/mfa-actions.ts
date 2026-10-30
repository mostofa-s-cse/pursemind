"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/security/audit";
import { rateLimit } from "@/lib/security/rate-limit";
import { idSchema } from "@/lib/schemas/common";
import type { ActionResult } from "@/types/domain";
import type { AuthResult } from "./schemas";
import { APP_NAME } from "@/lib/brand";

const codeSchema = z.string().trim().regex(/^\d{6}$/);
const safeNext = (next: string | undefined) => (next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/dashboard");

/** Signed-in user plus the MFA rate limit; every MFA action goes through this. */
async function context() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const limited = await rateLimit("mfa", user.id);
  return { supabase, user, limited: !limited.ok };
}

/**
 * Second step of sign-in: check the 6-digit code from the user's authenticator app. Rate limited per user, so a
 * stolen password plus guessing cannot get through. On success the session becomes aal2 (cookies are updated).
 */
export async function verifyMfaCode(input: unknown, next?: string): Promise<AuthResult> {
  const code = codeSchema.safeParse(input);
  if (!code.success) return { error: "mfa.invalidCode" };
  const { supabase, limited } = await context();
  if (limited) return { error: "errors.rateLimited" };

  const { data: factors } = await supabase.auth.mfa.listFactors();
  const factor = factors?.totp.find((f) => f.status === "verified");
  if (!factor) redirect(safeNext(next));

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code: code.data });
  if (error) return { error: "mfa.invalidCode" };
  await audit("mfa_verified");
  redirect(safeNext(next));
}

/** Starts adding an authenticator app: returns the QR code (SVG data URL) and the secret for manual entry. */
export async function startMfaEnrollment(): Promise<ActionResult<{ factorId: string; qr: string; secret: string }>> {
  const { supabase, limited } = await context();
  if (limited) return { ok: false, error: "errors.rateLimited" };

  // An earlier attempt that was never confirmed would block a new one with the same name; clear it first.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const f of factors?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  if (factors?.totp.some((f) => f.status === "verified")) return { ok: false, error: "mfa.alreadyOn" };

  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Authenticator app", issuer: APP_NAME });
  if (error || !data) return { ok: false, error: "errors.generic" };
  return { ok: true, data: { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret } };
}

/** Finishes adding the app: the first code proves the user scanned it. The session becomes aal2. */
export async function confirmMfaEnrollment(input: unknown): Promise<ActionResult> {
  const parsed = z.object({ factorId: idSchema, code: codeSchema }).safeParse(input);
  if (!parsed.success) return { ok: false, error: "mfa.invalidCode" };
  const { supabase, limited } = await context();
  if (limited) return { ok: false, error: "errors.rateLimited" };

  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: parsed.data.factorId, code: parsed.data.code });
  if (error) return { ok: false, error: "mfa.invalidCode" };
  await audit("mfa_enabled");
  revalidatePath("/settings");
  return { ok: true };
}

/**
 * Turns two-step sign-in off. Needs a session that already passed a code (aal2), so a stolen password alone cannot
 * remove it. Admins and support cannot turn it off: the admin area requires it.
 */
export async function removeMfa(input: unknown): Promise<ActionResult> {
  const factorId = idSchema.safeParse(input);
  if (!factorId.success) return { ok: false, error: "errors.generic" };
  const { supabase, user, limited } = await context();
  if (limited) return { ok: false, error: "errors.rateLimited" };

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.currentLevel !== "aal2") return { ok: false, error: "mfa.needCode" };
  const { data: staff } = await supabase.rpc("is_support");
  if (staff) return { ok: false, error: "mfa.requiredForStaff" };

  const { error } = await supabase.auth.mfa.unenroll({ factorId: factorId.data });
  if (error) return { ok: false, error: "errors.generic" };
  await audit("mfa_disabled", { user: user.id.slice(0, 8) });
  revalidatePath("/settings");
  return { ok: true };
}
