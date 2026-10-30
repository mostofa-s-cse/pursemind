/**
 * Values that end up inside a PostgREST filter string (`.or("description.ilike.%term%,...")`) must not be able to
 * change the filter's structure. Supabase sends everything else as bound parameters, so these strings are the only
 * place where user text meets query syntax. Allow-list, not block-list: letters and digits in any script (Bangla
 * included), combining marks, spaces and a few harmless symbols. Everything else, including PostgREST's own syntax
 * characters `, . ( ) : " *` and LIKE wildcards `% _`, becomes a space.
 */
export function searchTerm(raw: string, max = 100): string {
  return raw
    .normalize("NFC")
    .replace(/[^\p{L}\p{N}\p{M}\s\-'&@#/]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}
