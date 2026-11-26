import "server-only";
import { decryptNoteText, notesAad } from "@/lib/notes-crypto";
import { allRows } from "./ledger-core";
import { matchesQuery, openRows, plainText, previewOf, sortNotes, titleOrFallback } from "./notes-core";
import { requireUser } from "./session";

export type NoteListItem = {
  id: string;
  title: string;
  preview: string;
  folderId: string | null;
  pinned: boolean;
  updatedAt: string;
  deletedAt: string | null;
};
export type NoteFull = NoteListItem & { rawTitle: string; body: unknown; version: number };
export type FolderItem = { id: string; name: string; count: number };

type NoteRow = {
  id: string;
  user_id: string;
  folder_id: string | null;
  title_enc: string;
  body_enc: string;
  pinned: boolean;
  version: number;
  updated_at: string;
  deleted_at: string | null;
};

/** Decrypts one row. Throws NoteDecryptError for a wrong key, a damaged value or an unsealed restore marker. */
function open(row: NoteRow): NoteFull & { text: string } {
  const rawTitle = decryptNoteText(row.title_enc, notesAad("title_enc", row.id, row.user_id));
  const body: unknown = JSON.parse(decryptNoteText(row.body_enc, notesAad("body_enc", row.id, row.user_id)));
  return {
    id: row.id,
    rawTitle,
    title: titleOrFallback(rawTitle, body),
    preview: previewOf(body),
    text: plainText(body),
    body,
    folderId: row.folder_id,
    pinned: row.pinned,
    version: row.version,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const COLUMNS = "id,user_id,folder_id,title_enc,body_enc,pinned,version,updated_at,deleted_at";

/**
 * The signed-in user's notes (row level security scopes the query), decrypted, filtered and sorted in memory: the text
 * is ciphertext in Postgres, so it cannot be searched there. Fine for thousands of notes.
 */
export async function listNotes(opts: { folderId?: string | "none"; q?: string; trash?: boolean } = {}): Promise<{ notes: NoteListItem[]; unreadable: number }> {
  const { supabase } = await requireUser();
  const rows = await allRows<NoteRow>((from, to) => {
    let query = supabase.from("notes").select(COLUMNS);
    query = opts.trash ? query.not("deleted_at", "is", null) : query.is("deleted_at", null);
    if (opts.folderId === "none") query = query.is("folder_id", null);
    else if (opts.folderId) query = query.eq("folder_id", opts.folderId);
    return query.order("id").range(from, to);
  });
  // One note that cannot be opened must not hide the rest; it is counted and the page says so. When none opens, this throws.
  const { opened, failed } = openRows(rows, open);
  const items = opened.filter((n) => !opts.q || matchesQuery({ title: n.title, text: n.text }, opts.q));
  const notes = sortNotes(items.map((n) => ({ id: n.id, title: n.title, preview: n.preview, folderId: n.folderId, pinned: n.pinned, updatedAt: n.updatedAt, deletedAt: n.deletedAt })));
  return { notes, unreadable: failed };
}

export async function getNote(id: string): Promise<NoteFull | null> {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.from("notes").select(COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { id: noteId, rawTitle, title, preview, body, folderId, pinned, version, updatedAt, deletedAt } = open(data);
  return { id: noteId, rawTitle, title, preview, body, folderId, pinned, version, updatedAt, deletedAt };
}

export async function listFolders(): Promise<FolderItem[]> {
  const { supabase } = await requireUser();
  const [{ data: folders, error }, { data: notes, error: noteError }] = await Promise.all([
    supabase.from("note_folders").select("id,name").order("name"),
    supabase.from("notes").select("folder_id").is("deleted_at", null).not("folder_id", "is", null).limit(5000),
  ]);
  if (error || noteError) throw new Error((error ?? noteError)!.message);
  const counts = new Map<string, number>();
  for (const n of notes ?? []) counts.set(n.folder_id as string, (counts.get(n.folder_id as string) ?? 0) + 1);
  return (folders ?? []).map((f) => ({ id: f.id, name: f.name, count: counts.get(f.id) ?? 0 }));
}
