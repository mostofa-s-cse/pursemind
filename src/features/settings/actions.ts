"use server";

import { idSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createHash } from "node:crypto";
import { createClient as createAnonClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/data/session";
import { env } from "@/lib/env";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { rateLimit } from "@/lib/security/rate-limit";
import { deleteAccountSchema } from "./schemas";
import { audit } from "@/lib/security/audit";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";

const profileSchema = z.object({
  fullName: z.string().trim().min(1, "validation.nameRequired").max(80, "validation.tooLong"),
  locale: z.enum(["en", "bn"]),
});

export async function updateProfile(input: unknown): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({ full_name: parsed.data.fullName, locale: parsed.data.locale }).eq("id", user.id);
  if (error) return { ok: false, error: "errors.generic" };
  revalidatePath("/", "layout");
  return { ok: true };
}

const passwordSchema = z.object({
  password: z
    .string()
    .min(8, "validation.passwordShort")
    .max(72, "validation.passwordShort")
    .regex(/[a-z]/, "validation.passwordShort")
    .regex(/[A-Z]/, "validation.passwordShort")
    .regex(/[0-9]/, "validation.passwordShort"),
});

export async function changePassword(input: unknown): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const { supabase } = await requireUser();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: "errors.generic" };
  await audit("password_changed");
  return { ok: true };
}

const categorySchema = z.object({
  name: z.string().trim().min(1, "validation.nameRequired").max(60, "validation.tooLong"),
  nameBn: z.string().trim().max(60, "validation.tooLong").optional().transform((v) => v || null),
  kind: z.enum(["income", "expense"]),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "validation.colorInvalid"),
});

export async function addCategory(input: unknown): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("categories").insert({
    user_id: user.id,
    name: parsed.data.name,
    name_bn: parsed.data.nameBn,
    kind: parsed.data.kind,
    color: parsed.data.color,
    icon: "tag",
    is_default: false,
  });
  if (error) return { ok: false, error: "errors.generic" };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Only custom categories can be removed; transactions that used one just become uncategorized. */
export async function deleteCategory(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("categories").delete().eq("id", id).eq("is_default", false);
  if (error) return { ok: false, error: "errors.generic" };
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Starts permanent account deletion. Requires the current password (a stolen session alone can't wipe an account)
 * and the typed word DELETE. The deletion itself is a worker job: only the worker holds the service role that can
 * delete an auth user. The client then polls the job until the account is gone.
 */
export async function deleteAccount(input: unknown): Promise<ActionResult<{ jobId: string }>> {
  const parsed = deleteAccountSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };

  const { user } = await requireUser();
  if (!user.email) return { ok: false, error: "errors.generic" };

  // Same per-account throttle as sign-in: this is a password check too.
  const limited = await rateLimit("authAccount", createHash("sha256").update(user.id).digest("hex"));
  if (!limited.ok) return { ok: false, error: "errors.rateLimited" };

  // Verify the password with a throwaway client so the user's real session is untouched.
  const verifier = createAnonClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const { error: authError } = await verifier.auth.signInWithPassword({ email: user.email, password: parsed.data.password });
  if (authError) return { ok: false, error: "errors.generic", fieldErrors: { password: "settings:danger.errors.wrongPassword" } };
  // scope "local": end only the session this check just created. The default is "global", which would revoke every
  // session of the user, including the one making this request.
  await verifier.auth.signOut({ scope: "local" });

  const queued = await enqueueJob("account.delete", {}, { dedupeKey: `delete:${user.id}` });
  if (!queued.ok) return { ok: false, error: queued.reason === "overloaded" ? "errors.rateLimited" : "errors.generic" };
  return { ok: true, data: { jobId: queued.jobId } };
}
