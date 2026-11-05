import { createClient } from "@supabase/supabase-js";
import { hostname } from "node:os";
import { loadWorkerEnv } from "./env";
import { isPermanent, PermanentError } from "./errors";
import { handlers } from "./jobs";
import { actAsUser, type UserSession } from "./impersonate";
import { SessionPool } from "./session-pool";
import { cleanupTransientFiles } from "./housekeeping";
import { log } from "./log";
import { Queue, type JobRow } from "./queue";
import { runAsUser } from "../src/lib/data/session";
import { today } from "../src/lib/dates";
import { sweepRecurring } from "./recurring-sweep";
import { sweepSeal } from "./seal-sweep";

const env = loadWorkerEnv({ ...process.env, WORKER_ID: process.env.WORKER_ID || `${hostname()}-${process.pid}` });
const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const queue = new Queue(admin, env.WORKER_ID, env.WORKER_LEASE_SECONDS);
// One shared session per user (see session-pool.ts for why).
const sessions = new SessionPool<UserSession>((userId) => actAsUser(admin, env, userId));

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let stopping = false;
const inflight = new Set<Promise<void>>();

async function execute(job: JobRow): Promise<void> {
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

async function main() {
  log("info", "worker starting", { worker: env.WORKER_ID, concurrency: env.WORKER_CONCURRENCY, lease_s: env.WORKER_LEASE_SECONDS, types: Object.keys(handlers).join(",") });

  for (const sig of ["SIGTERM", "SIGINT"] as const) {
    process.on(sig, () => {
      if (!stopping) log("info", "shutdown requested, draining", { signal: sig, inflight: inflight.size });
      stopping = true;
    });
  }

  let backoff = 1000;
  let lastReap = 0;
  let lastRecurring = 0;
  let lastCleanup = Date.now() - 55 * 60_000; // first pass about 5 minutes after start, then hourly
  while (!stopping) {
    try {
      if (Date.now() - lastReap > 30_000) {
        lastReap = Date.now();
        const reaped = await queue.reap();
        if (reaped) log("warn", "reaped expired leases", { reaped });
      }

      if (Date.now() - lastRecurring > 10 * 60_000) {
        lastRecurring = Date.now();
        const posted = await sweepRecurring(admin, sessions, today(), env.DATA_ENCRYPTION_KEY).catch((e) => (log("warn", "recurring sweep failed", { error: String(e) }), 0));
        if (posted) log("info", "posted recurring transactions", { posted });
        const sealed = await sweepSeal(admin, sessions, env.DATA_ENCRYPTION_KEY).catch((e) => (log("warn", "sealing sweep failed", { error: String(e) }), 0));
        if (sealed) log("info", "sealed leftover amount markers", { sealed });
      }

      if (Date.now() - lastCleanup > 60 * 60_000) {
        lastCleanup = Date.now();
        const removed = await cleanupTransientFiles(admin).catch((e) => (log("warn", "cleanup failed", { error: String(e) }), 0));
        if (removed) log("info", "removed expired transient files", { removed });
      }

      const free = env.WORKER_CONCURRENCY - inflight.size;
      const jobs = free > 0 ? await queue.claim(free) : [];
      for (const job of jobs) {
        const p = execute(job).finally(() => inflight.delete(p));
        inflight.add(p);
      }
      backoff = 1000;
      if (jobs.length === 0) await Promise.race([sleep(env.WORKER_POLL_MS), ...inflight]);
    } catch (e) {
      log("error", "queue error, backing off", { error: String(e), backoff_ms: backoff });
      await sleep(backoff);
      backoff = Math.min(backoff * 2, 30_000);
    }
  }

  // Drain: finish what we started, but not forever. Anything left keeps its lease and is re-queued by the reaper.
  const drained = await Promise.race([Promise.allSettled([...inflight]).then(() => true), sleep(env.WORKER_SHUTDOWN_GRACE_MS).then(() => false)]);
  await sessions.closeAll();
  log("info", drained ? "worker stopped cleanly" : "worker stopped with jobs still running", { inflight: inflight.size });
  process.exit(drained ? 0 : 1);
}

main().catch((e) => {
  log("error", "worker crashed", { error: String(e) });
  process.exit(1);
});
