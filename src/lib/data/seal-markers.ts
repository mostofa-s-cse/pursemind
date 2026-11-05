import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { amountAad, encryptAmount } from "@/lib/money-crypto";
import { allRows } from "./ledger-core";

const BATCH = 1000;

/** What each table keeps encrypted: [amount column, optional second column]. Transfers carry a fee too. */
const TABLES = [
  { table: "transactions", col: "amount_enc" },
  { table: "accounts", col: "opening_balance_enc" },
  { table: "recurring_transactions", col: "amount_enc" },
  { table: "transfers", col: "amount_enc", col2: "fee_enc" },
] as const;

const paisaOf = (marker: unknown): number => {
  const m = /^plain:(-?\d+)$/.exec(String(marker));
  if (!m) throw new Error("malformed amount marker");
  return Number(m[1]);
};

/**
 * Replaces every 'plain:<paisa>' marker the signed-in user owns with real ciphertext (see migration 029: a backup
 * restore and the conversion of old rows leave markers because Postgres has no key). Run as the owner: row level
 * security scopes both the read and the write. Returns how many rows were sealed.
 */
export async function sealMarkers(supabase: SupabaseClient<Database>, key?: string): Promise<number> {
  let sealed = 0;
  for (const { table, col, ...rest } of TABLES) {
    const col2 = "col2" in rest ? rest.col2 : undefined;
    const select = ["id", "user_id", col, col2].filter(Boolean).join(",");
    // Read everything first, then write: sealed rows stop matching, which would shift the paging.
    const rows = (await allRows((from, to) =>
      (supabase.from(table) as unknown as { select: (s: string) => { like: (c: string, p: string) => { order: (c: string) => { range: (a: number, b: number) => PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }> } } } })
        .select(select).like(col, "plain:%").order("id").range(from, to),
    )) as Record<string, string>[];

    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH).map((r) => ({
        id: r.id,
        enc: encryptAmount(paisaOf(r[col]), amountAad(table, col, r.id, r.user_id), key),
        ...(col2 ? { enc2: encryptAmount(paisaOf(r[col2]), amountAad(table, col2, r.id, r.user_id), key) } : {}),
      }));
      const { data, error } = await supabase.rpc("seal_amounts", { p_table: table, p_rows: batch });
      if (error) throw new Error(error.message);
      sealed += Number(data ?? 0);
    }
  }
  return sealed;
}
