import "server-only";
import { cache } from "react";
import { LedgerCache } from "./ledger-cache";
import { type Ledger, loadLedgerFrom } from "./ledger-core";
import { getProfile, requireUser } from "./session";

// One cache per server process (kept across hot reloads in development). Bounded by rows and age, see LedgerCache.
const store = ((globalThis as { __ledgerCache?: LedgerCache<Ledger> }).__ledgerCache ??= new LedgerCache<Ledger>({ maxRows: 150_000, ttlMs: 10 * 60_000 }));

/**
 * The signed-in user's accounts and transactions, decrypted, once per request. Fetching and decrypting a whole history
 * is the slow part of a page view, so the result is kept in memory for as long as the user's `ledger_version` (read
 * with the profile every page already loads, so the check costs nothing extra) has not changed: the database bumps it
 * whenever a transaction or account of theirs changes, from any instance, the worker or a restore.
 */
export const loadLedger = cache(async (): Promise<Ledger> => {
  const { supabase, user } = await requireUser();
  const version = (await getProfile())?.ledger_version;
  if (version === undefined) return loadLedgerFrom(supabase);
  const hit = store.get(user.id, version);
  if (hit) return hit;
  const ledger = await loadLedgerFrom(supabase);
  store.set(user.id, version, ledger, ledger.txs.length + ledger.accounts.length);
  return ledger;
});
