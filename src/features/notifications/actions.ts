"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import type { ActionResult } from "@/types/domain";

const refresh = () => revalidatePath("/", "layout");

export async function markRead(id: string): Promise<ActionResult> {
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

export async function deleteNotification(id: string): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notifications").delete().eq("id", id);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
