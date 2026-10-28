import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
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
