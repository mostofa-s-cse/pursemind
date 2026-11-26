import type { SupabaseClient } from "@supabase/supabase-js";
import { sealMarkers } from "../src/lib/data/seal-markers";
import { sealNoteMarkers } from "../src/lib/data/notes-seal";
import { log } from "./log";
import type { SessionPool } from "./session-pool";
import type { UserSession } from "./impersonate";

/**
 * Seals any amount still stored as a 'plain:<paisa>' marker, for every user that has some. A restore normally seals
 * its own markers; this is the safety net for one that failed, or for restore_backup called outside the worker, so a
 * marker never stays readable in the database. One user failing never stops the others.
 */
export async function sweepSeal(
  admin: SupabaseClient,
  sessions: Pick<SessionPool<UserSession>, "acquire">,
  key: string,
  seal: typeof sealMarkers = async (client, k) => (await sealMarkers(client, k)) + (await sealNoteMarkers(client, k)),
): Promise<number> {
  const { data: users, error } = await admin.rpc("users_with_unsealed_amounts");
  if (error) throw new Error(error.message);
  let total = 0;
  for (const userId of (users ?? []) as string[]) {
    const lease = await sessions.acquire(userId);
    try {
      total += await seal(lease.session.client, key);
    } catch (e) {
      log("error", "sealing sweep failed for a user", { user: userId, error: String(e).slice(0, 200) });
    } finally {
      lease.release();
    }
  }
  return total;
}
