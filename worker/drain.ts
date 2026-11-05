import type { JobRow, Queue } from "./queue";

/**
 * Runs queued jobs until the queue is empty or the time budget is used. This is what a serverless function does in
 * place of the always-on worker loop: Vercel runs it right after an export or restore is requested, and from a daily
 * cron as a safety net. Expired leases are put back first, so a job a previous run did not finish is retried.
 * One job failing never stops the others (the job runner records the failure itself).
 */
export async function drainJobs(
  queue: Pick<Queue, "claim" | "reap">,
  run: (job: JobRow) => Promise<void>,
  opts: { budgetMs: number; concurrency: number; now?: () => number },
): Promise<{ ran: number; reaped: number }> {
  const now = opts.now ?? Date.now;
  const start = now();
  const reaped = await queue.reap();
  let ran = 0;
  while (now() - start < opts.budgetMs) {
    const jobs = await queue.claim(opts.concurrency);
    if (jobs.length === 0) break;
    await Promise.allSettled(jobs.map(run));
    ran += jobs.length;
  }
  return { ran, reaped };
}
