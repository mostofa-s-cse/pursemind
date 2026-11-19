import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";
import { amountAad, decryptAmount, encryptAmount } from "@/lib/money-crypto";
import { allRows } from "./ledger-core";

const BATCH = 1000;

/** What each table keeps encrypted: [amount column, optional second column]. Transfers carry a fee too. */
const TABLES = [
  { table: "transactions", col: "amount_enc" },
  { table: "accounts", col: "opening_balance_enc" },
  { table: "recurring_transactions", col: "amount_enc" },
  { table: "transfers", col: "amount_enc", col2: "fee_enc" },
  { table: "transaction_splits", col: "amount_enc" },
] as const;

const paisaOf = (marker: unknown): number => {
  const m = /^plain:(-?\d+)$/.exec(String(marker));
  if (!m) throw new Error("malformed amount marker");
  return Number(m[1]);
};

/**
 * Sealing writes new ciphertext over the markers. If the key is a valid one but not the key the existing amounts were
 * sealed with (a laptop .env.local pointed at the wrong database, say), everything would be sealed with the wrong key.
 * So first read one amount that is already sealed and make sure this key opens it. A user whose amounts are all
 * markers has nothing to compare with; that first seal defines the key.
 */
async function assertKeyMatches(supabase: SupabaseClient<Database>, key?: string): Promise<void> {
  const { data, error } = await supabase.from("accounts").select("id,user_id,opening_balance_enc").not("opening_balance_enc", "like", "plain:%").limit(1);
  if (error) throw new Error(error.message);
  const row = data?.[0];
  if (!row) return;
  try {
    decryptAmount(row.opening_balance_enc, amountAad("accounts", "opening_balance_enc", row.id, row.user_id), key);
  } catch {
    throw new Error("DATA_ENCRYPTION_KEY does not open the amounts that are already sealed: wrong key, nothing was written");
  }
}

/**
 * Replaces every 'plain:<paisa>' marker the signed-in user owns with real ciphertext (see migration 029: a backup
 * restore and the conversion of old rows leave markers because Postgres has no key). Run as the owner: row level
 * security scopes both the read and the write. Returns how many rows were sealed.
 */
export async function sealMarkers(supabase: SupabaseClient<Database>, key?: string): Promise<number> {
  await assertKeyMatches(supabase, key);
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
