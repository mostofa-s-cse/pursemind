import "server-only";
import { createClient } from "@supabase/supabase-js";
import { after } from "next/server";
import { today } from "@/lib/dates";
import { drainJobs } from "../../../worker/drain";
import { executeJob } from "../../../worker/execute";
import { loadWorkerEnv } from "../../../worker/env";
import { cleanupTransientFiles } from "../../../worker/housekeeping";
import { actAsUser, type UserSession } from "../../../worker/impersonate";
import { log } from "../../../worker/log";
import { Queue } from "../../../worker/queue";
import { sweepRecurring } from "../../../worker/recurring-sweep";
import { sweepSeal } from "../../../worker/seal-sweep";
import { SessionPool } from "../../../worker/session-pool";
import { createThrottle } from "./throttle";

/**
 * The always-on worker, run inside a serverless function. Vercel cannot keep a process alive, so the same job code
 * (worker/execute.ts) runs here: right after a user asks for an export, restore, AI insight or account deletion
 * (`drainSoon`), and once a day from a cron (`runMaintenance`) as a safety net. It needs the service role key and
 * DATA_ENCRYPTION_KEY in the environment, like the worker does.
 */
const BUDGET_MS = 240_000; // the routes set maxDuration = 300

let cached: ReturnType<typeof build> | null = null;
function build() {
  const env = loadWorkerEnv({ ...process.env, WORKER_ID: `vercel-${Math.random().toString(36).slice(2, 8)}` });
  const admin = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const queue = new Queue(admin, env.WORKER_ID, env.WORKER_LEASE_SECONDS);
  const sessions = new SessionPool<UserSession>((userId) => actAsUser(admin, env, userId));
  return { env, admin, queue, sessions };
}

/** Runs queued jobs until the queue is empty or the budget is used. */
export async function runJobsInProcess(budgetMs = BUDGET_MS) {
  const c = (cached ??= build());
  return drainJobs(c.queue, (job) => executeJob(c, job), { budgetMs, concurrency: Math.min(c.env.WORKER_CONCURRENCY, 2) });
}

/** The daily pass: queued jobs, recurring transactions, leftover amount markers, expired transient files. */
export async function runMaintenance() {
  const c = (cached ??= build());
  const jobs = await runJobsInProcess(BUDGET_MS / 2);
  const key = c.env.DATA_ENCRYPTION_KEY;
  const recurring = await sweepRecurring(c.admin, c.sessions, today(), key).catch((e) => (log("warn", "recurring sweep failed", { error: String(e) }), 0));
  const sealed = await sweepSeal(c.admin, c.sessions, key).catch((e) => (log("warn", "sealing sweep failed", { error: String(e) }), 0));
  const removed = await cleanupTransientFiles(c.admin).catch((e) => (log("warn", "cleanup failed", { error: String(e) }), 0));
  return { ...jobs, recurring, sealed, removed };
}

// The enqueue call also "succeeds" when it hands back a job queued a few minutes ago, so a page view cannot tell a fresh
// job from an old one. Running the queue at most every 30 s per server instance keeps page views cheap and still means
// no job waits longer than that for the next page view.
const layoutDrainAllowed = createThrottle(30_000);
export const drainThrottled = (): Promise<unknown> => (layoutDrainAllowed() ? runJobsInProcess() : Promise.resolve());

/** Call after enqueueing: runs the queue once the response has been sent. A missing key only logs, it never breaks the request. */
export function drainSoon() {
  after(async () => {
    try {
      await runJobsInProcess();
    } catch (e) {
      log("error", "job drain failed", { error: String(e).slice(0, 300) });
    }
  });
}
