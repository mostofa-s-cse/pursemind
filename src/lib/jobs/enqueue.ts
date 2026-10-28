import "server-only";
import { requireUser } from "@/lib/data/session";
import { jobPayloadSchemas, type JobPayload, type JobType } from "./schemas";

export type EnqueueResult =
  | { ok: true; jobId: string }
  | { ok: false; reason: "overloaded" | "busy" | "invalid" | "error" };

type Options = {
  /** Collapse concurrent requests: only one active job per key. */
  dedupeKey?: string;
  /** Don't create another job of this type if one was created within this many seconds. */
  minIntervalSeconds?: number;
};

/**
 * Validate the payload, then ask the database to enqueue. The database enforces the type allowlist, per-user caps
 * and load shedding; this maps its refusals onto a small set of reasons callers can show to the user.
 */
export async function enqueueJob<T extends JobType>(type: T, payload: JobPayload<T>, options: Options = {}): Promise<EnqueueResult> {
  const parsed = jobPayloadSchemas[type].safeParse(payload);
  if (!parsed.success) return { ok: false, reason: "invalid" };

  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("enqueue_job", {
    p_type: type,
    p_payload: parsed.data as never,
    p_dedupe_key: options.dedupeKey,
    p_min_interval: options.minIntervalSeconds ? `${options.minIntervalSeconds} seconds` : undefined,
  });

  if (error) {
    if (error.code === "P0001") return { ok: false, reason: "overloaded" };
    if (error.code === "P0002") return { ok: false, reason: "busy" };
    return { ok: false, reason: "error" };
  }
  return { ok: true, jobId: data as string };
}
