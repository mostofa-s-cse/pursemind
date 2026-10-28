import { z } from "zod";
import { idSchema, isoDateSchema } from "@/lib/schemas/common";

/**
 * Keyset pagination cursors. The cursor is the last row's sort key, base64url-encoded JSON. It is client-supplied,
 * so it is decoded and validated with zod before any value reaches a PostgREST filter string.
 */
export type Sort = "date" | "amount";
export type CursorRow = { id: string; created_at: string; transaction_date: string; amount: number | string };

const timestampSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})$/);
const dateCursorSchema = z.tuple([isoDateSchema, timestampSchema, idSchema]);
const amountCursorSchema = z.tuple([z.string().regex(/^\d{1,16}(?:\.\d{1,2})?$/), idSchema]);

export const encodeCursor = (sort: Sort, r: CursorRow) =>
  Buffer.from(JSON.stringify(sort === "amount" ? [String(r.amount), r.id] : [r.transaction_date, r.created_at, r.id])).toString("base64url");

export function decodeCursor(sort: Sort, raw: string): string[] | null {
  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const parsed = (sort === "amount" ? amountCursorSchema : dateCursorSchema).safeParse(json);
  return parsed.success ? [...parsed.data] : null;
}
