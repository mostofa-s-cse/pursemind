import "server-only";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { clientIp } from "@/lib/security/rate-limit";

export type AuditEvent = "signup" | "login" | "logout_all" | "password_changed" | "export" | "backup_download" | "restore" | "terms_accepted" | "mfa_enabled" | "mfa_disabled" | "mfa_verified";

/**
 * Appends to the user's audit trail through a security-definer function (clients cannot write the
 * table directly). Never throws: auditing must not break the action it records.
 */
export async function audit(event: AuditEvent, meta: Record<string, string | number | boolean> = {}) {
  try {
    const h = await headers();
    const supabase = await createClient();
    await supabase.rpc("write_audit", { p_event: event, p_ip: clientIp(h), p_user_agent: h.get("user-agent") ?? undefined, p_meta: meta });
  } catch (error) {
    console.error("[audit] failed", event, error);
  }
}
