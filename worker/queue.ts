import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export { JOB_TYPES, type JobType } from "../src/lib/jobs/schemas";

/** Typed wrapper around the queue's SQL functions (service_role only). Rows are validated on the way in. */
export const jobRowSchema = z.object({
  id: z.uuid(),
  user_id: z.uuid().nullable(),
  type: z.string(),
  payload: z.unknown(),
  attempts: z.number().int(),
  max_attempts: z.number().int(),
});
export type JobRow = z.infer<typeof jobRowSchema>;

export class Queue {
  constructor(
    private db: SupabaseClient,
    private workerId: string,
    private leaseSeconds: number,
  ) {}

  async claim(limit: number): Promise<JobRow[]> {
    const { data, error } = await this.db.rpc("claim_jobs", { p_worker: this.workerId, p_limit: limit, p_lease_seconds: this.leaseSeconds });
    if (error) throw new Error(`claim_jobs failed: ${error.message}`);
    return z.array(jobRowSchema).parse(data ?? []);
  }

  async heartbeat(id: string): Promise<boolean> {
    const { data, error } = await this.db.rpc("heartbeat_job", { p_id: id, p_worker: this.workerId, p_lease_seconds: this.leaseSeconds });
    if (error) throw new Error(`heartbeat failed: ${error.message}`);
    return data === true;
  }

  async complete(id: string, result: unknown): Promise<boolean> {
    const { data, error } = await this.db.rpc("complete_job", { p_id: id, p_worker: this.workerId, p_result: (result ?? null) as never });
    if (error) throw new Error(`complete_job failed: ${error.message}`);
    return data === true;
  }

  async fail(id: string, message: string, retryable: boolean): Promise<string> {
    const { data, error } = await this.db.rpc("fail_job", { p_id: id, p_worker: this.workerId, p_error: message.slice(0, 1000), p_retryable: retryable });
    if (error) throw new Error(`fail_job failed: ${error.message}`);
    return String(data);
  }

  async reap(): Promise<number> {
    const { data, error } = await this.db.rpc("reap_expired_jobs");
    if (error) throw new Error(`reap failed: ${error.message}`);
    return Number(data ?? 0);
  }
}
