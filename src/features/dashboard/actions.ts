"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import type { ActionResult } from "@/types/domain";
import { toPrefs, widgetsInput } from "./widgets";

/** Saves which dashboard widgets are hidden (an empty list restores the default layout). Only the user's own profile row. */
export async function saveDashboardWidgets(input: unknown): Promise<ActionResult> {
  const parsed = widgetsInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic" };
  const { supabase, user } = await requireUser();
  const { error } = await supabase.from("profiles").update({ dashboard_widgets: toPrefs(parsed.data.hidden) }).eq("id", user.id);
  if (error) return { ok: false, error: "errors.generic" };
  revalidatePath("/dashboard");
  return { ok: true };
}
