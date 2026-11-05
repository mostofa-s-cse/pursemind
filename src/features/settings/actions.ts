"use server";

import { idSchema } from "@/lib/schemas/common";
import { ICON_NAMES } from "@/components/icon";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createHash } from "node:crypto";
import { requireUser } from "@/lib/data/session";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { drainSoon } from "@/lib/jobs/serverless";
import { rateLimit } from "@/lib/security/rate-limit";
import { verifyPassword } from "@/lib/security/reauth";
import { deleteAccountSchema } from "./schemas";
import { audit } from "@/lib/security/audit";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { passwordSchema } from "./password-schema";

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

export async function changePassword(input: unknown): Promise<ActionResult> {
  const parsed = passwordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const { supabase, user } = await requireUser();
  if (!user.email) return { ok: false, error: "errors.generic" };

  // A stolen or left-open session must not be enough to take over the account: ask for the current password, with the
  // same per-account throttle as sign-in because this is a password check too.
  const limited = await rateLimit("authAccount", createHash("sha256").update(user.id).digest("hex"));
  if (!limited.ok) return { ok: false, error: "errors.rateLimited" };
  if (!(await verifyPassword(user.email, parsed.data.current))) {
    return { ok: false, error: "errors.generic", fieldErrors: { current: "settings:danger.errors.wrongPassword" } };
  }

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
  icon: z.enum(ICON_NAMES as [string, ...string[]]).catch("tag"),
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
    icon: parsed.data.icon,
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

  if (!(await verifyPassword(user.email, parsed.data.password))) {
    return { ok: false, error: "errors.generic", fieldErrors: { password: "settings:danger.errors.wrongPassword" } };
  }

  const queued = await enqueueJob("account.delete", {}, { dedupeKey: `delete:${user.id}` });
  if (!queued.ok) return { ok: false, error: queued.reason === "overloaded" ? "errors.rateLimited" : "errors.generic" };
  drainSoon();
  return { ok: true, data: { jobId: queued.jobId } };
}
