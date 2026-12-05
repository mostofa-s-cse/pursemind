export const CHAT_TITLE_MAX = 60;

/** A short title from the first question: one line, cut at a word where it can be. */
export function titleFrom(text: string): string {
  const one = text.replace(/\s+/g, " ").trim();
  if (one.length <= CHAT_TITLE_MAX) return one || "…";
  const cut = one.slice(0, CHAT_TITLE_MAX);
  const space = cut.lastIndexOf(" ");
  return `${(space > 30 ? cut.slice(0, space) : cut).trimEnd()}…`;
}
