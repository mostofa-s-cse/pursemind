"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/data/session";
import { encryptNoteText, notesAad } from "@/lib/notes-crypto";
import { booleanSchema, idSchema, nullableIdSchema } from "@/lib/schemas/common";
import { fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/types/domain";
import { EMPTY_DOC, folderSchema, noteCreateSchema, noteSaveSchema } from "./schemas";

const refresh = () => revalidatePath("/", "layout");
const seal = (title: string, body: unknown, id: string, userId: string) => ({
  title_enc: encryptNoteText(title, notesAad("title_enc", id, userId)),
  body_enc: encryptNoteText(JSON.stringify(body), notesAad("body_enc", id, userId)),
});

/** The row id is chosen here, before the insert, because it is part of what the ciphertext is bound to. */
export async function createNote(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = noteCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic" };
  const { supabase, user } = await requireUser();
  const id = crypto.randomUUID();
  const { error } = await supabase.from("notes").insert({ id, user_id: user.id, folder_id: parsed.data.folderId, ...seal("", EMPTY_DOC, id, user.id) });
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true, data: { id } };
}

/** Optimistic concurrency: only the version the editor started from may be overwritten. */
export async function saveNote(input: unknown): Promise<ActionResult<{ version: number }>> {
  const parsed = noteSaveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const v = parsed.data;
  const { supabase, user } = await requireUser();
  const { data, error } = await supabase
    .from("notes")
    .update({ ...seal(v.title, v.body, v.id, user.id), version: v.version + 1 })
    .eq("id", v.id)
    .eq("version", v.version)
    .is("deleted_at", null)
    .select("version");
  if (error) return { ok: false, error: "errors.generic" };
  if (!data?.length) {
    const { data: still } = await supabase.from("notes").select("id").eq("id", v.id).is("deleted_at", null).maybeSingle();
    return { ok: false, error: still ? "notes:errors.conflict" : "errors.notFound" };
  }
  refresh();
  return { ok: true, data: { version: data[0].version } };
}

export async function setNotePinned(rawId: unknown, rawPinned: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  const pinned = booleanSchema.safeParse(rawPinned);
  if (!id.success || !pinned.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notes").update({ pinned: pinned.data }).eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function moveNote(rawId: unknown, rawFolderId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  const folder = nullableIdSchema.safeParse(rawFolderId);
  if (!id.success || !folder.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notes").update({ folder_id: folder.data }).eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function trashNote(rawId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notes").update({ deleted_at: new Date().toISOString() }).eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function restoreNote(rawId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notes").update({ deleted_at: null }).eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

/** Only a note that is already in the trash can be deleted for good. */
export async function deleteNoteForever(rawId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("notes").delete().eq("id", id.data).not("deleted_at", "is", null);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}

export async function saveFolder(rawId: unknown, input: unknown): Promise<ActionResult> {
  const idResult = nullableIdSchema.safeParse(rawId);
  if (!idResult.success) return { ok: false, error: "errors.notFound" };
  const parsed = folderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "errors.generic", fieldErrors: fieldErrors(parsed.error) };
  const { supabase, user } = await requireUser();
  const id = idResult.data;
  const res = id
    ? await supabase.from("note_folders").update({ name: parsed.data.name }).eq("id", id)
    : await supabase.from("note_folders").insert({ user_id: user.id, name: parsed.data.name });
  if (res.error) {
    return res.error.code === "23505"
      ? { ok: false, error: "errors.generic", fieldErrors: { name: "notes:validation.folderExists" } }
      : { ok: false, error: "errors.generic" };
  }
  refresh();
  return { ok: true };
}

export async function deleteFolder(rawId: unknown): Promise<ActionResult> {
  const id = idSchema.safeParse(rawId);
  if (!id.success) return { ok: false, error: "errors.notFound" };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("note_folders").delete().eq("id", id.data);
  if (error) return { ok: false, error: "errors.generic" };
  refresh();
  return { ok: true };
}
