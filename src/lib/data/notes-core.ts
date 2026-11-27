/** Pure helpers for notes (no server-only import, so they can be unit-tested and shared with the worker). */

export type NoteDoc = { type: string; content?: NoteDoc[]; text?: string; attrs?: Record<string, unknown> };

const isNode = (v: unknown): v is NoteDoc => typeof v === "object" && v !== null && !Array.isArray(v) && typeof (v as NoteDoc).type === "string";

/** Text of an editor document, blocks separated by a space; anything that is not a document gives "". */
export function plainText(doc: unknown): string {
  const parts: string[] = [];
  const walk = (node: unknown) => {
    if (!isNode(node)) return;
    if (typeof node.text === "string") parts.push(node.text);
    if (Array.isArray(node.content)) node.content.forEach(walk);
  };
  walk(doc);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

export function previewOf(doc: unknown, max = 120): string {
  const text = plainText(doc);
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** The title, else the first non-empty line (block) of the body, else "" (the UI shows a translated "Untitled"). */
export function titleOrFallback(title: string, doc: unknown): string {
  const t = title.trim();
  if (t) return t;
  if (isNode(doc) && Array.isArray(doc.content)) {
    for (const block of doc.content) {
      const line = plainText(block);
      if (line) return line;
    }
  }
  return "";
}

/** Every whitespace-separated term must appear in the title or the text, ignoring case. */
export function matchesQuery(item: { title: string; text: string }, q: string): boolean {
  const terms = q.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return true;
  const hay = `${item.title}\n${item.text}`.toLocaleLowerCase();
  return terms.every((term) => hay.includes(term));
}

/** Pinned first, then the most recently edited. Returns a new array. */
export function sortNotes<T extends { pinned: boolean; updatedAt: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt.localeCompare(a.updatedAt));
}

/**
 * Opens every row, skipping the ones that fail (counted, so the page can say so). When none opens, the first error is
 * thrown: that is a wrong key or a broken setup, and must show the error state, never an empty list.
 */
export function openRows<T, R>(rows: T[], open: (row: T) => R): { opened: R[]; failed: number } {
  const opened: R[] = [];
  let failed = 0;
  let firstError: unknown;
  for (const row of rows) {
    try {
      opened.push(open(row));
    } catch (e) {
      failed++;
      firstError ??= e;
    }
  }
  if (opened.length === 0 && failed > 0) throw firstError;
  return { opened, failed };
}
