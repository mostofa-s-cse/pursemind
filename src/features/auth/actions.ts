"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { audit } from "@/lib/security/audit";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { forgotPasswordSchema, resetPasswordSchema, signInSchema, signUpSchema, type AuthResult } from "./schemas";
import { TERMS_VERSION } from "@/lib/legal";
import { mfaState } from "./mfa";
import { signUpErrorKey } from "./signup-error";

const safeNext = (next: string | undefined) =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

export async function signIn(input: unknown, next?: string, turnstileToken?: string): Promise<AuthResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { error: "errors.invalidCredentials" };
  const ip = clientIp(await headers());

  // Throttle per account as well as per IP, so a botnet can't spread guesses over many addresses. The bot check and both
  // limits are independent network calls, so they run together instead of one after another (each is a round trip).
  const emailKey = createHash("sha256").update(parsed.data.email.toLowerCase()).digest("hex");
  const [human, byAccount, byIp] = await Promise.all([verifyTurnstile(turnstileToken, ip), rateLimit("authAccount", emailKey), rateLimit("auth", ip)]);
  if (!human) return { error: "errors.botCheck" };
  if (!byAccount.ok || !byIp.ok) return { error: "errors.rateLimited" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "errors.invalidCredentials" };

  await audit("login");
  // Accounts with an authenticator app need the 6-digit code before the session is full strength (aal2).
  if ((await mfaState(supabase)).needsCode) redirect(`/login/mfa?next=${encodeURIComponent(safeNext(next))}`);
  redirect(safeNext(next));
}

export async function signUp(input: unknown, turnstileToken?: string): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "errors.invalidEmail" };
  const ip = clientIp(await headers());
  if (!(await verifyTurnstile(turnstileToken, ip))) return { error: "errors.botCheck" };
  if (!(await rateLimit("auth", ip)).ok) return { error: "errors.rateLimited" };

  const supabase = await createClient();
  // Friendly message first; the database trigger on auth.users enforces the same rules for any other route in.
  const { data: rule } = await supabase.rpc("signup_check", { p_email: parsed.data.email });
  if (rule === "closed") return { error: "errors.signupClosed" };
  if (rule === "not_allowed") return { error: "errors.signupNotAllowed" };

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      // The sign-up trigger copies terms_version to the profile with the server time (migration 018).
      data: { full_name: parsed.data.fullName, terms_version: TERMS_VERSION },
      emailRedirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/confirmed`,
    },
  });

  if (error) {
    // Say what really went wrong (name the cause in the log, never the address) instead of blaming the email.
    console.error("[signup] failed:", error.code ?? error.status ?? "unknown", error.message);
    return { error: signUpErrorKey(error) };
  }
  // With email confirmation on there is no session yet.
  if (!data.session) return { confirmEmail: true };
  await audit("signup");
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Revokes every session on every device, including this one. */
export async function signOutEverywhere() {
  const supabase = await createClient();
  await audit("logout_all");
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login");
}

/**
 * Always answers "sent" for any well-formed email, so the form can't be used to discover which addresses have accounts.
 * Abuse is bounded per IP and per address; the email itself is sent (or not) by the auth server.
 */
export async function requestPasswordReset(input: unknown, turnstileToken?: string): Promise<AuthResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return { error: "errors.invalidEmail" };

  const ip = clientIp(await headers());
  if (!(await verifyTurnstile(turnstileToken, ip))) return { error: "errors.botCheck" };
  const emailKey = createHash("sha256").update(parsed.data.email.toLowerCase()).digest("hex");
  const [byIp, byEmail] = await Promise.all([rateLimit("auth", ip), rateLimit("passwordReset", emailKey)]);
  if (!byIp.ok || !byEmail.ok) return { error: "errors.rateLimited" };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/reset-password`,
  });
  if (error) console.error("[auth] reset email not sent:", error.code ?? error.status); // never shown to the user
  return { sent: true };
}

/** Runs with the short-lived session created by the emailed recovery link. */
export async function updatePassword(input: unknown): Promise<AuthResult> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "errors.weakPassword" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "errors.linkExpired" };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: /same|different|reuse/i.test(error.message) ? "errors.samePassword" : "errors.generic" };

  await supabase.auth.signOut({ scope: "others" }); // anyone holding an old session is logged out
  await audit("password_changed");
  redirect("/dashboard");
}

/** Starts "Continue with Google": the auth server returns Google's consent URL; the browser comes back to /auth/callback. */
export async function signInWithGoogle(next?: string): Promise<AuthResult> {
  const ip = clientIp(await headers());
  const limited = await rateLimit("auth", ip);
  if (!limited.ok) return { error: "errors.rateLimited" };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(safeNext(next))}` },
  });
  if (error || !data.url) return { error: "errors.googleUnavailable" };
  redirect(data.url);
}
