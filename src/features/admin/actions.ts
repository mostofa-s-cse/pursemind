"use server";

import { revalidatePath } from "next/cache";
import { adminContext, reauthenticate, rpcFailure } from "@/lib/admin/action";
import { forgetAiKey } from "@/lib/ai/key";
import { env } from "@/lib/env";
import { encryptSecret } from "@/lib/secrets";
import { invalidateSettings } from "@/lib/settings";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { aiKeySchema, clearAiKeySchema, saveSettingSchema } from "./settings-schemas";
import { changeRoleSchema, deleteUserSchema, restoreUserSchema, signOutUserSchema, suspendUserSchema, unsuspendUserSchema } from "./schemas";

const invalid = (error: Parameters<typeof fieldErrors>[0]): ActionResult => ({ ok: false, error: "Please check the form", fieldErrors: fieldErrors(error) });

export async function signOutUser(input: unknown): Promise<ActionResult<{ sessions: number }>> {
  const parsed = signOutUserSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("support");
  if (ctx.error) return ctx.error;

  const { data, error } = await ctx.supabase.rpc("admin_force_signout", { p_user: parsed.data.userId, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath(`/admin/users/${parsed.data.userId}`);
  return { ok: true, data: { sessions: data ?? 0 } };
}

export async function suspendUser(input: unknown): Promise<ActionResult> {
  const parsed = suspendUserSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;

  const { error } = await ctx.supabase.rpc("admin_suspend_user", { p_user: parsed.data.userId, p_reason: parsed.data.reason, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath("/admin/users", "layout");
  return { ok: true };
}

export async function unsuspendUser(input: unknown): Promise<ActionResult> {
  const parsed = unsuspendUserSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;

  const { error } = await ctx.supabase.rpc("admin_unsuspend_user", { p_user: parsed.data.userId, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath("/admin/users", "layout");
  return { ok: true };
}

export async function changeUserRole(input: unknown): Promise<ActionResult> {
  const parsed = changeRoleSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;
  const denied = await reauthenticate(ctx.user, parsed.data.password);
  if (denied) return denied;

  const { error } = await ctx.supabase.rpc("admin_set_role", { p_user: parsed.data.userId, p_role: parsed.data.role, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath("/admin", "layout");
  return { ok: true };
}

/**
 * Queues permanent deletion of someone else's account. Asks for the admin's password and the target's email typed
 * out. The deletion itself is the worker's `account.delete` job; the audit row is written by the database function.
 */
export async function deleteUser(input: unknown): Promise<ActionResult<{ purgeAt: string }>> {
  const parsed = deleteUserSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;
  const denied = await reauthenticate(ctx.user, parsed.data.password);
  if (denied) return denied;

  // Compare against the stored email, not anything the browser sent besides what the admin typed.
  const { data: target, error: lookup } = await ctx.supabase.rpc("admin_get_user", { p_user: parsed.data.userId, p_ip: ctx.ip });
  if (lookup) return rpcFailure(lookup);
  const email = (target as { email?: string } | null)?.email;
  if (!email || email.toLowerCase() !== parsed.data.confirmEmail.toLowerCase()) {
    return { ok: false, error: "That email does not match", fieldErrors: { confirmEmail: "That email does not match" } };
  }

  const { data: purgeAt, error } = await ctx.supabase.rpc("admin_schedule_user_deletion", { p_user: parsed.data.userId, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath("/admin/users", "layout");
  return { ok: true, data: { purgeAt: purgeAt as string } };
}

/** Cancels a scheduled deletion: the person can sign in again and nothing was lost. Admin only. */
export async function restoreUser(input: unknown): Promise<ActionResult> {
  const parsed = restoreUserSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;

  const { error } = await ctx.supabase.rpc("admin_restore_user", { p_user: parsed.data.userId, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath("/admin/users", "layout");
  return { ok: true };
}

/**
 * Saves one platform setting. Admin only, asks for the password again, and the database function validates the
 * sign-up and blocklist values once more and writes the audit row. Field errors come back as `value.<field>`.
 */
export async function saveSetting(input: unknown): Promise<ActionResult> {
  const parsed = saveSettingSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;
  const denied = await reauthenticate(ctx.user, parsed.data.password);
  if (denied) return denied;

  const { error } = await ctx.supabase.rpc("admin_set_setting", { p_key: parsed.data.key, p_value: parsed.data.value, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  invalidateSettings();
  revalidatePath("/", "layout");
  return { ok: true };
}

const AI_KEY = "anthropic_api_key";

/**
 * Stores the AI key. It is encrypted here with the server's SECRETS_ENCRYPTION_KEY before it goes anywhere near the
 * database; only the last four characters are kept in the clear, to show which key is set. Never returned or logged.
 */
export async function saveAiKey(input: unknown): Promise<ActionResult> {
  const parsed = aiKeySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const master = env().SECRETS_ENCRYPTION_KEY;
  if (!master) return { ok: false, error: "Set SECRETS_ENCRYPTION_KEY in the server environment first (openssl rand -base64 32), then restart." };
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;
  const denied = await reauthenticate(ctx.user, parsed.data.password);
  if (denied) return denied;

  const key = parsed.data.key;
  const { error } = await ctx.supabase.rpc("admin_set_secret", { p_name: AI_KEY, p_cipher: encryptSecret(key, AI_KEY, master), p_last4: key.slice(-4), p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  forgetAiKey();
  revalidatePath("/admin/settings");
  return { ok: true };
}

/** Removes the stored key; the ANTHROPIC_API_KEY environment variable, if any, applies again. */
export async function clearAiKey(input: unknown): Promise<ActionResult> {
  const parsed = clearAiKeySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const ctx = await adminContext("admin");
  if (ctx.error) return ctx.error;
  const denied = await reauthenticate(ctx.user, parsed.data.password);
  if (denied) return denied;

  const { error } = await ctx.supabase.rpc("admin_clear_secret", { p_name: AI_KEY, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  forgetAiKey();
  revalidatePath("/admin/settings");
  return { ok: true };
}
