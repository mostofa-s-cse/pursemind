"use server";

import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "@/lib/env";
import { audit } from "@/lib/security/audit";
import { verifyTurnstile } from "@/lib/security/turnstile";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { createClient } from "@/lib/supabase/server";
import { signInSchema, signUpSchema, type AuthResult } from "./schemas";

const safeNext = (next: string | undefined) =>
  next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

export async function signIn(input: unknown, next?: string, turnstileToken?: string): Promise<AuthResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return { error: "errors.invalidCredentials" };
  if (!(await verifyTurnstile(turnstileToken, clientIp(await headers())))) return { error: "errors.botCheck" };

  // Throttle per account as well as per IP, so a botnet can't spread guesses over many addresses.
  const emailKey = createHash("sha256").update(parsed.data.email.toLowerCase()).digest("hex");
  const byAccount = await rateLimit("authAccount", emailKey);
  const byIp = await rateLimit("auth", clientIp(await headers()));
  if (!byAccount.ok || !byIp.ok) return { error: "errors.rateLimited" };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "errors.invalidCredentials" };

  await audit("login");
  redirect(safeNext(next));
}

export async function signUp(input: unknown, turnstileToken?: string): Promise<AuthResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "errors.invalidEmail" };
  const ip = clientIp(await headers());
  if (!(await verifyTurnstile(turnstileToken, ip))) return { error: "errors.botCheck" };
  if (!(await rateLimit("auth", ip)).ok) return { error: "errors.rateLimited" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${env().NEXT_PUBLIC_SITE_URL}/auth/callback`,
    },
  });

  if (error) {
    return { error: /registered|exists/i.test(error.message) ? "errors.emailTaken" : "errors.invalidEmail" };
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
