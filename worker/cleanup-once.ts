import { createClient } from "@supabase/supabase-js";
import { loadWorkerEnv } from "./env";
import { cleanupTransientFiles } from "./housekeeping";
import { log } from "./log";

/** Run the transient-file cleanup once (also what the worker does hourly). Handy for ops and for testing. */
async function main() {
  const env = loadWorkerEnv();
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const removed = await cleanupTransientFiles(admin);
  log("info", "cleanup finished", { removed });
}

main().catch((e) => {
  log("error", "cleanup failed", { error: String(e) });
  process.exit(1);
});
