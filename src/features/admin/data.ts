import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { pageRange } from "@/lib/schemas/pagination";
import { decodeCursor, encodeCursor } from "./schemas";

type Client = SupabaseClient<Database>;

export const USERS_PAGE_SIZE = 25;

export async function listUsers(supabase: Client, { q, after }: { q?: string; after?: string }) {
  const cursor = decodeCursor(after);
  // Ask for one extra row to know whether another page exists.
  const { data, error } = await supabase.rpc("admin_list_users", {
    p_search: q,
    p_limit: USERS_PAGE_SIZE + 1,
    p_before_created: cursor?.createdAt,
    p_before_id: cursor?.id,
  });
  if (error) throw new Error("Could not load users");
  const rows = data ?? [];
  const page = rows.slice(0, USERS_PAGE_SIZE);
  const last = page.at(-1);
  return { rows: page, next: rows.length > USERS_PAGE_SIZE && last ? encodeCursor(last.created_at, last.user_id) : null };
}

export const AUDIT_PAGE_SIZE = 50;

export type AuditRow = { id: number; actor_id: string | null; action: string; target_user_id: string | null; ip: string | null; meta: Record<string, unknown>; created_at: string };

/**
 * Admin activity, newest first, keyset-paged by id. Support and admins may read the table (row level security checks the
 * role). Opening a user page is logged too; those rows stay hidden unless asked for, or the list drowns in them.
 */
export async function listAudit(supabase: Client, { action, user, after }: { action?: string; user?: string; after?: number }) {
  let q = supabase.from("admin_audit_log").select("id, actor_id, action, target_user_id, ip, meta, created_at").order("id", { ascending: false }).limit(AUDIT_PAGE_SIZE + 1);
  if (action) q = q.eq("action", action);
  else q = q.neq("action", "user_viewed");
  if (user) q = q.or(`target_user_id.eq.${user},actor_id.eq.${user}`);
  if (after) q = q.lt("id", after);
  const { data, error } = await q;
  if (error) throw new Error("Could not load the audit log");
  const rows = (data ?? []) as AuditRow[];
  const page = rows.slice(0, AUDIT_PAGE_SIZE);
  return { rows: page, next: rows.length > AUDIT_PAGE_SIZE ? (page.at(-1)?.id ?? null) : null };
}

/** Numbered page of the audit log with the total, for the data table. Same filters as listAudit. */
export async function pageAudit(supabase: Client, { action, user, page, size }: { action?: string; user?: string; page: number; size: number }): Promise<{ rows: AuditRow[]; total: number }> {
  let q = supabase.from("admin_audit_log").select("id, actor_id, action, target_user_id, ip, meta, created_at", { count: "exact" }).order("id", { ascending: false });
  if (action) q = q.eq("action", action);
  else q = q.neq("action", "user_viewed");
  if (user) q = q.or(`target_user_id.eq.${user},actor_id.eq.${user}`);
  const { from, to } = pageRange(page, size);
  const { data, count, error } = await q.range(from, to);
  if (!error) return { rows: (data ?? []) as AuditRow[], total: count ?? 0 };
  if (error.code !== "PGRST103") throw new Error("Could not load the audit log");
  return { rows: [] as AuditRow[], total: page > 1 ? (await pageAudit(supabase, { action, user, page: 1, size })).total : 0 };
}

export type AdminUserDetail = {
  id: string;
  email: string;
  full_name: string | null;
  role: "user" | "support" | "admin";
  locale: string;
  currency: string;
  created_at: string;
  last_sign_in_at: string | null;
  email_confirmed_at: string | null;
  suspended_at: string | null;
  suspended_reason: string | null;
  counts: Record<"accounts" | "transactions" | "transfers" | "budgets" | "goals" | "debts" | "recurring", number>;
  files: { count: number; bytes: number };
  recent_events: { event: string; ip: string | null; user_agent: string | null; created_at: string }[];
  active_sessions: number;
};

export async function getUserDetail(supabase: Client, id: string, ip: string): Promise<AdminUserDetail | null> {
  const { data, error } = await supabase.rpc("admin_get_user", { p_user: id, p_ip: ip });
  if (error) return null;
  return data as unknown as AdminUserDetail;
}
