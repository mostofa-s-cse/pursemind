import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { actAsUser } from "./impersonate";
import { loadWorkerEnv } from "./env";
import { log } from "./log";
import { loadLedgerFrom } from "../src/lib/data/ledger-core";
import { toPaisa } from "../src/lib/money";

export type Expected = { accountId: string; paisa: number; txCount: number };

/** The CSV taken from the plaintext database before the migration: account_id,balance,tx_count (with a header line). */
export function parseSnapshot(csv: string): Expected[] {
  const lines = csv.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) throw new Error("snapshot is empty");
  return lines.slice(1).map((line, i) => {
    const [accountId, balance, count] = line.split(",");
    if (!accountId || !/^-?\d+(\.\d+)?$/.test(balance ?? "") || !/^\d+$/.test(count ?? "")) throw new Error(`bad snapshot line ${i + 2}: ${line}`);
    return { accountId, paisa: toPaisa(Number(balance)), txCount: Number(count) };
  });
}

export function compareBalances(expected: Expected[], actual: Map<string, { paisa: number; txCount: number }>): string[] {
  const problems: string[] = [];
  for (const e of expected) {
    const a = actual.get(e.accountId);
    if (!a) problems.push(`${e.accountId}: account missing after the migration`);
    else {
      if (a.paisa !== e.paisa) problems.push(`${e.accountId}: balance ${a.paisa / 100} after, ${e.paisa / 100} before`);
      if (a.txCount !== e.txCount) problems.push(`${e.accountId}: ${a.txCount} transactions after, ${e.txCount} before`);
    }
  }
  return problems;
}

/**
 * After the migration: for every user in the snapshot, load their ledger as that user (decrypting everything) and
 * check each account's balance and transaction count against the plaintext numbers taken beforehand.
 *   pnpm encrypt:verify <snapshot.csv> <user-id-list.txt>
 * Prints only account ids and counts of differences, never amounts of accounts that match. Exits 1 on any difference.
 */
async function main() {
  const [snapshotPath, usersPath] = process.argv.slice(2);
  if (!snapshotPath || !usersPath) throw new Error("usage: encrypt:verify <snapshot.csv> <user-ids.txt>");
  const expected = parseSnapshot(readFileSync(snapshotPath, "utf8"));
  const userIds = readFileSync(usersPath, "utf8").split(/\s+/).filter(Boolean);
  const env = loadWorkerEnv();
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });

  const actual = new Map<string, { paisa: number; txCount: number }>();
  for (const userId of userIds) {
    const session = await actAsUser(admin, env, userId);
    try {
      const ledger = await loadLedgerFrom(session.client, env.DATA_ENCRYPTION_KEY);
      const counts = new Map<string, number>();
      for (const t of ledger.txs) counts.set(t.account_id, (counts.get(t.account_id) ?? 0) + 1);
      for (const a of ledger.accounts) actual.set(a.id, { paisa: toPaisa(a.current_balance), txCount: counts.get(a.id) ?? 0 });
    } finally {
      await session.revoke();
    }
  }
  const problems = compareBalances(expected, actual);
  for (const p of problems) log("error", "mismatch", { detail: p });
  log("info", "verify finished", { accounts: expected.length, users: userIds.length, mismatches: problems.length });
  if (problems.length > 0) process.exit(1);
}

if (process.argv[1]?.endsWith("verify-balances.ts")) {
  main().catch((e) => {
    log("error", "verify failed", { error: String(e) });
    process.exit(1);
  });
}
