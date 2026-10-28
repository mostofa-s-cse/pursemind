import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Queue is considered stalled when the oldest runnable job has waited this long (worker down or overwhelmed). */
const STALLED_AFTER_SECONDS = 300;

/**
 * Liveness plus the two things that make the app unhealthy without crashing it: the database not answering, and the
 * background queue not draining. Public and numbers-only. 503 only for the database; a stalled queue reports
 * "degraded" with 200 so the site stays up while an alert fires.
 */
export async function GET() {
  const started = Date.now();
  let db = false;
  let queue: { queued: number; running: number; oldestQueuedSeconds: number; failedLastHour: number } | null = null;
  try {
    const supabase = await createClient();
    const [ping, depth] = await Promise.all([supabase.rpc("health"), supabase.rpc("queue_depth")]);
    db = !ping.error && ping.data === 1;
    const row = depth.data?.[0];
    if (row) queue = { queued: row.queued, running: row.running, oldestQueuedSeconds: row.oldest_queued_seconds, failedLastHour: row.failed_last_hour };
  } catch {
    db = false;
  }

  const stalled = !!queue && queue.queued > 0 && queue.oldestQueuedSeconds > STALLED_AFTER_SECONDS;
  const status = !db ? "down" : stalled ? "degraded" : "ok";
  return NextResponse.json({ status, db, queue, ms: Date.now() - started }, { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
