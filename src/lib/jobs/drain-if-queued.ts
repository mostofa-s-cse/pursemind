import type { EnqueueResult } from "./enqueue";

/**
 * After a background job was enqueued, run the queue (once the response has gone out, see lib/jobs/serverless.ts).
 * Nothing is run when the job was not queued, and a failing run never reaches the caller. Without this the job would
 * wait for the daily cron, and /api/health would report the queue as stalled.
 */
export async function drainIfQueued(
  queued: Promise<EnqueueResult | undefined>,
  drain: () => Promise<unknown>,
  onError: (e: unknown) => void = () => undefined,
): Promise<boolean> {
  const result = await queued;
  if (!result?.ok) return false;
  try {
    await drain();
  } catch (e) {
    onError(e);
  }
  return true;
}
