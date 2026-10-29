"use server";

import { revalidatePath } from "next/cache";
import { adminContext, reauthenticate, rpcFailure } from "@/lib/admin/action";
import { invalidateSettings } from "@/lib/settings";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { saveSettingSchema } from "./settings-schemas";
import { changeRoleSchema, deleteUserSchema, signOutUserSchema, suspendUserSchema, unsuspendUserSchema } from "./schemas";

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
export async function deleteUser(input: unknown): Promise<ActionResult<{ jobId: string }>> {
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

  const { data: jobId, error } = await ctx.supabase.rpc("admin_delete_user", { p_user: parsed.data.userId, p_ip: ctx.ip });
  if (error) return rpcFailure(error);
  revalidatePath("/admin/users", "layout");
  return { ok: true, data: { jobId: jobId as string } };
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
