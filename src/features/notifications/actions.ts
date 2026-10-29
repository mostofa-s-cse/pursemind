"use server";

import { idSchema } from "@/lib/schemas/common";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import type { ActionResult } from "@/types/domain";
import { decodeCursor, encodeCursor, listNotificationsSchema, NOTIFICATION_PAGE_SIZE, type NotificationRow } from "./format";

const refresh = () => revalidatePath("/", "layout");

export async function markRead(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function markAllRead(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notifications").update({ is_read: true }).eq("is_read", false);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function deleteNotification(rawId: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(rawId);
  if (!parsedId.success) return { ok: false, error: "errors.notFound" };
  const id = parsedId.data;
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notifications").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

/**
 * One page of the signed-in user's notifications, newest first, keyset-paged so infinite scroll never skips or
 * repeats rows. Row level security limits it to the caller's own rows.
 */
export async function listNotifications(input: unknown): Promise<ActionResult<{ rows: NotificationRow[]; next: string | null }>> {
  const parsed = listNotificationsSchema.safeParse(input ?? {});
  if (!parsed.success) return { ok: false, error: "errors.generic" };
  const cursor = decodeCursor(parsed.data.cursor);
  const { supabase } = await requireUser();

  let q = supabase
    .from("notifications")
    .select("id, type, title, body, link, is_read, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(NOTIFICATION_PAGE_SIZE + 1);
  if (parsed.data.unreadOnly) q = q.eq("is_read", false);
  // Rows strictly older than the cursor (same timestamp breaks the tie by id).
  if (cursor) q = q.or(`created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`);

  const { data, error } = await q;
  if (error) return { ok: false, error: "errors.generic" };
  const rows = (data ?? []) as NotificationRow[];
  const page = rows.slice(0, NOTIFICATION_PAGE_SIZE);
  const last = page.at(-1);
  return { ok: true, data: { rows: page, next: rows.length > NOTIFICATION_PAGE_SIZE && last ? encodeCursor(last) : null } };
}
