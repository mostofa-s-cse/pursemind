import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { decryptNoteText, encryptNoteText, notesAad, NoteDecryptError } from "@/lib/notes-crypto";
import { allRows } from "./ledger-core";

/**
 * A backup restore writes notes with markers, 'plain:<base64url of the text>', in title_enc and body_enc, because
 * Postgres has no key (the same idea as the amount markers of migration 029). The app then replaces every marker with
 * real ciphertext bound to the final row id. Readers refuse a marker, so nothing shows until it is sealed.
 */
const PREFIX = "plain:";
const BATCH = 50;

export const isNoteMarker = (value: string): boolean => value.startsWith(PREFIX);
export const markerOf = (text: string): string => PREFIX + Buffer.from(text, "utf8").toString("base64url");
export function textOfMarker(marker: string): string {
  if (!isNoteMarker(marker) || !/^[A-Za-z0-9_-]*$/.test(marker.slice(PREFIX.length))) throw new Error("malformed note marker");
  return Buffer.from(marker.slice(PREFIX.length), "base64url").toString("utf8");
}

export type NoteSealRow = { id: string; user_id: string; title_enc: string; body_enc: string };

/** Ciphertext for every column of the row that is still a marker; a column that is already sealed is kept as it is. */
export function sealNoteRows(rows: NoteSealRow[], key?: string): { id: string; title_enc: string; body_enc: string }[] {
  return rows.map((r) => ({
    id: r.id,
    title_enc: isNoteMarker(r.title_enc) ? encryptNoteText(textOfMarker(r.title_enc), notesAad("title_enc", r.id, r.user_id), key) : r.title_enc,
    body_enc: isNoteMarker(r.body_enc) ? encryptNoteText(textOfMarker(r.body_enc), notesAad("body_enc", r.id, r.user_id), key) : r.body_enc,
  }));
}

/**
 * Sealing writes new ciphertext over the markers. If the key is valid but is not the key the user's existing notes were
 * sealed with, everything would be sealed with the wrong key: first make sure this key opens one note that is already
 * sealed. A user whose notes are all markers has nothing to compare with; that first seal defines the key.
 */
export function assertNoteKey(sealed: NoteSealRow | undefined, key?: string): void {
  if (!sealed) return;
  try {
    decryptNoteText(sealed.title_enc, notesAad("title_enc", sealed.id, sealed.user_id), key);
  } catch (e) {
    if (e instanceof NoteDecryptError) throw new Error("DATA_ENCRYPTION_KEY does not open the notes that are already sealed: wrong key, nothing was written");
    throw e;
  }
}

/** Seals every note marker the signed-in user owns (row level security scopes the read and the write). Returns the count. */
export async function sealNoteMarkers(supabase: SupabaseClient<Database>, key?: string): Promise<number> {
  const { data: probe, error: probeError } = await supabase.from("notes").select("id,user_id,title_enc,body_enc").not("title_enc", "like", "plain:%").limit(1);
  if (probeError) throw new Error(probeError.message);
  assertNoteKey(probe?.[0], key);

  // Read everything first, then write: sealed rows stop matching, which would shift the paging.
  const rows = await allRows<NoteSealRow>((from, to) =>
    supabase.from("notes").select("id,user_id,title_enc,body_enc").or("title_enc.like.plain:%,body_enc.like.plain:%").order("id").range(from, to),
  );
  let sealed = 0;
  for (let i = 0; i < rows.length; i += BATCH) {
    const { data, error } = await supabase.rpc("seal_notes", { p_rows: sealNoteRows(rows.slice(i, i + BATCH), key) });
    if (error) throw new Error(error.message);
    sealed += Number(data ?? 0);
  }
  return sealed;
}
