import { isNetworkError } from "@/lib/net/guard";
export type PollOutcome = { ok: true; result: unknown } | { ok: false; code: string };

/**
 * Polls a background job from the browser: 1 s first, easing to 3 s, giving up after `timeoutMs`.
 * Failure codes come from GET /api/jobs/:id (vetted codes or "failed"), plus "timeout" and "generic".
 */
export async function pollJob(jobId: string, timeoutMs = 180_000): Promise<PollOutcome> {
  const deadline = Date.now() + timeoutMs;
  let delay = 1000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.3, 3000);
    let job: { status: string; result?: unknown; errorCode?: string };
    try {
      const res = await fetch(`/api/jobs/${jobId}`, { cache: "no-store" });
      if (!res.ok) return { ok: false, code: res.status >= 500 ? "server" : "generic" };
      job = await res.json();
    } catch (error) {
      return { ok: false, code: isNetworkError(error) ? "offline" : "server" };
    }
    if (job.status === "succeeded") return { ok: true, result: job.result };
    if (job.status === "failed") return { ok: false, code: job.errorCode ?? "generic" };
  }
  return { ok: false, code: "timeout" };
}

/** Maps an enqueue refusal (HTTP status + error code) to the code the UI translates. */
export const enqueueFailureCode = (status: number, error?: string) =>
  error === "feature_disabled" ? "feature_disabled" : status === 429 ? "busy" : status === 503 ? "overloaded" : (error ?? "generic");
