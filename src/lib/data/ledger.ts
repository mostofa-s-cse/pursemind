import "server-only";
import { cache } from "react";
import { loadLedgerFrom } from "./ledger-core";
import { requireUser } from "./session";

/** The signed-in user's accounts and transactions, decrypted. Loaded once per request. */
export const loadLedger = cache(async () => loadLedgerFrom((await requireUser()).supabase));
