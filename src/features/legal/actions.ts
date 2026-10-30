"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { TERMS_VERSION } from "@/lib/legal";
import type { ActionResult } from "@/types/domain";

/** The signed-in user accepts the current Terms and Privacy Policy. Only the current version can be accepted. */
export async function acceptCurrentTerms(): Promise<ActionResult> {
  const { supabase } = await requireUser();
  const { error } = await supabase.rpc("accept_terms", { p_version: TERMS_VERSION });
  if (error) return { ok: false, error: "errors.generic" };
  revalidatePath("/", "layout");
  return { ok: true };
}
