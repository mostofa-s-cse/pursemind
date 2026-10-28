import "server-only";
import { notFound } from "next/navigation";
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
  return { ...ctx, profile: profile!, isAdmin: isAdmin(profile) };
}

export async function requireAdmin() {
  const ctx = await requireSupport();
  if (!ctx.isAdmin) notFound();
  return ctx;
}
