"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data/session";
import type { ActionResult } from "@/types/domain";

/** <user id>/avatar-<uuid>.<ext>, the only shape the database accepts too. The folder must be the caller's own id. */
const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const avatarPathSchema = z.string().regex(new RegExp(`^${UUID}/avatar-${UUID}\\.(webp|jpg|png)$`, "i"));

/**
 * Makes an uploaded file the user's profile picture. The browser uploads straight to the private bucket (storage
 * policies allow only the owner's folder); this checks the path, proves the file is readable by the owner, saves it
 * on the profile and deletes the previous picture.
 */
export async function setAvatar(input: unknown): Promise<ActionResult> {
  const parsed = avatarPathSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic" };
  const { supabase, user } = await requireUser();
  if (parsed.data.split("/")[0].toLowerCase() !== user.id) return { ok: false, error: "errors.generic" };

  // The file must exist and belong to this user (row level security on storage.objects).
  const { error: readError } = await supabase.storage.from("avatars").createSignedUrl(parsed.data, 60);
  if (readError) return { ok: false, error: "errors.generic" };

  const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", user.id).single();
  const { error } = await supabase.from("profiles").update({ avatar_path: parsed.data }).eq("id", user.id);
  if (error) return { ok: false, error: "errors.generic" };
  if (before?.avatar_path && before.avatar_path !== parsed.data) await supabase.storage.from("avatars").remove([before.avatar_path]);
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Removes the profile picture and its file. */
export async function removeAvatar(): Promise<ActionResult> {
  const { supabase, user } = await requireUser();
  const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", user.id).single();
  const { error } = await supabase.from("profiles").update({ avatar_path: null }).eq("id", user.id);
  if (error) return { ok: false, error: "errors.generic" };
  if (before?.avatar_path) await supabase.storage.from("avatars").remove([before.avatar_path]);
  revalidatePath("/", "layout");
  return { ok: true };
}
