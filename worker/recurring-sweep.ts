import type { SupabaseClient } from "@supabase/supabase-js";
import { runRecurringForUser } from "../src/lib/recurring/run";
import { log } from "./log";
import type { SessionPool } from "./session-pool";
import type { UserSession } from "./impersonate";

/**
 * Posts due recurring transactions for every user that has some. The database only says WHICH users
 * (recurring_due_users); each user is then handled as that user, so row level security applies and the amounts are
 * decrypted and re-encrypted here, where the key is. One user failing never stops the others.
 */
export async function sweepRecurring(
  admin: SupabaseClient,
  sessions: Pick<SessionPool<UserSession>, "acquire">,
  today: string,
  key: string,
  run: typeof runRecurringForUser = runRecurringForUser,
): Promise<number> {
  const { data: users, error } = await admin.rpc("recurring_due_users", { p_today: today });
  if (error) throw new Error(error.message);
  let total = 0;
  for (const userId of (users ?? []) as string[]) {
    const lease = await sessions.acquire(userId);
    try {
      total += await run(lease.session.client, userId, today, key);
    } catch (e) {
      log("error", "recurring sweep failed for a user", { user: userId, error: String(e).slice(0, 200) });
    } finally {
      lease.release();
    }
  }
  return total;
}
