export type NotesParams = { folder?: string; note?: string; q?: string; view?: "trash" };

/** The /notes URL for a set of view parameters; unset and empty ones are left out. */
export function notesHref(p: NotesParams): string {
  const qs = new URLSearchParams();
  for (const key of ["folder", "note", "q", "view"] as const) {
    const v = p[key];
    if (v) qs.set(key, v);
  }
  const s = qs.toString();
  return s ? `/notes?${s}` : "/notes";
}
