import { createClient } from "@supabase/supabase-js";
import { actAsUser } from "./impersonate";
import { loadWorkerEnv } from "./env";
import { log } from "./log";
import { sealMarkers } from "../src/lib/data/seal-markers";

/**
 * One-off backfill: encrypts every amount still stored as a 'plain:<paisa>' marker (existing rows after migration
 * 029, or a seed). Each user is handled as that user. Safe to re-run; exits non-zero if any user failed.
 *   pnpm encrypt:backfill
 */
async function main() {
  const env = loadWorkerEnv();
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  // Rows written by an old writer after the conversion have no marker yet: mark them, then seal everything.
  const { data: marked } = await admin.rpc("mark_plain_amounts");
  if (marked) log("info", "marked leftover plaintext amounts", { rows: marked });
  const { data: users, error } = await admin.rpc("users_with_unsealed_amounts");
  if (error) throw new Error(error.message);

  let total = 0;
  let failed = 0;
  for (const userId of (users ?? []) as string[]) {
    const session = await actAsUser(admin, env, userId);
    try {
      const n = await sealMarkers(session.client, env.DATA_ENCRYPTION_KEY);
      total += n;
      log("info", "sealed amounts", { user: userId, rows: n });
    } catch (e) {
      failed++;
      log("error", "sealing failed", { user: userId, error: String(e).slice(0, 200) });
    } finally {
      await session.revoke();
    }
  }
  const { data: left } = await admin.rpc("users_with_unsealed_amounts");
  log("info", "backfill finished", { users: (users ?? []).length, rows: total, failed, usersStillUnsealed: (left ?? []).length });
  if (failed > 0 || (left ?? []).length > 0) process.exit(1);
}

main().catch((e) => {
  log("error", "backfill failed", { error: String(e) });
  process.exit(1);
});
