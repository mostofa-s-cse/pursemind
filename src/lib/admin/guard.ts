import "server-only";
import { notFound, redirect } from "next/navigation";
import { mfaState } from "@/features/auth/mfa";
import { getProfile, requireUser } from "@/lib/data/session";
import { isAdmin, isSupport } from "./roles";

/**
 * Admin pages answer 404 (not 403) to everyone else, so the area's existence is not advertised. The role is read from
 * the database on every request; nothing is cached in the session or in user_metadata.
 */
export async function requireSupport() {
  const ctx = await requireUser();
  const profile = await getProfile();
  if (!isSupport(profile)) notFound();
  // Staff must use two-step sign-in: no authenticator app yet -> set one up; app but no code this session -> enter it.
  const mfa = await mfaState(ctx.supabase);
  if (!mfa.verified) redirect(mfa.enrolled ? "/login/mfa?next=/admin" : "/settings?mfa=required#mfa");
  return { ...ctx, profile: profile!, isAdmin: isAdmin(profile) };
}

export async function requireAdmin() {
  const ctx = await requireSupport();
  if (!ctx.isAdmin) notFound();
  return ctx;
}
