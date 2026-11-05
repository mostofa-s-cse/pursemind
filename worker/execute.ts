import type { SupabaseClient } from "@supabase/supabase-js";
import type { WorkerEnv } from "./env";
import { isPermanent, PermanentError } from "./errors";
import { handlers } from "./jobs";
import type { UserSession } from "./impersonate";
import type { SessionPool } from "./session-pool";
import { log } from "./log";
import type { JobRow, Queue } from "./queue";
import { runAsUser } from "../src/lib/data/session";

/** Everything one job needs: the admin client, the queue, the shared per-user sessions and the worker settings. */
export type ExecContext = {
  admin: SupabaseClient;
  queue: Queue;
  sessions: SessionPool<UserSession>;
  env: Pick<WorkerEnv, "WORKER_ID" | "WORKER_LEASE_SECONDS">;
};

/** Runs one claimed job as its owner and records the result. Shared by the always-on worker and the serverless drain. */
export async function executeJob({ admin, queue, sessions, env }: ExecContext, job: JobRow): Promise<void> {
  const started = Date.now();
  const base = { job: job.id, type: job.type, attempt: job.attempts, worker: env.WORKER_ID };
  const abort = new AbortController();
  let leaseLost = false;

  // Keep the lease alive while the handler runs. If we lose it (we were too slow or the DB hiccuped for too long),
  // another worker may already own the job: abort and do NOT write a result.
  const beat = setInterval(async () => {
    try {
      if (!(await queue.heartbeat(job.id))) {
        leaseLost = true;
        abort.abort(new Error("lease lost"));
      }
    } catch (e) {
      log("warn", "heartbeat error", { ...base, error: String(e) });
    }
  }, (env.WORKER_LEASE_SECONDS * 1000) / 3);

  let lease: Awaited<ReturnType<typeof sessions.acquire>> | null = null;
  try {
    const handler = handlers[job.type as keyof typeof handlers];
    if (!handler) throw new PermanentError(`no handler for job type ${job.type}`);
    if (!job.user_id) throw new PermanentError("job has no owner");

    const payload = handler.payload.safeParse(job.payload);
    if (!payload.success) throw new PermanentError(`invalid payload: ${payload.error.issues.map((i) => i.path.join(".") + ": " + i.message).join("; ")}`);

    lease = await sessions.acquire(job.user_id);
    const session = lease.session;
    const timeout = setTimeout(() => abort.abort(new Error("timeout")), handler.timeoutMs);
    try {
      const result = await runAsUser({ supabase: session.client, user: session.user }, () =>
        Promise.race([
          handler.run({ job, userId: job.user_id!, signal: abort.signal, admin }, payload.data as never),
          new Promise<never>((_, reject) => abort.signal.addEventListener("abort", () => reject(abort.signal.reason ?? new Error("aborted")), { once: true })),
        ]),
      );
      const checked = handler.result.safeParse(result);
      if (!checked.success) throw new PermanentError("handler returned an invalid result");
      if (leaseLost) return log("warn", "lease lost, result discarded", base);
      await queue.complete(job.id, checked.data);
      log("info", "job succeeded", { ...base, ms: Date.now() - started });
    } finally {
      clearTimeout(timeout);
    }
  } catch (e) {
    if (leaseLost) return log("warn", "lease lost, failure discarded", base);
    const message = e instanceof Error ? e.message : String(e);
    const outcome = await queue.fail(job.id, message, !isPermanent(e)).catch((err) => `fail-error:${String(err)}`);
    log("error", "job failed", { ...base, ms: Date.now() - started, outcome, error: message.slice(0, 300) });
  } finally {
    clearInterval(beat);
    lease?.release();
  }
}
