import { z } from "zod";
import { isoDateSchema, localeSchema } from "@/lib/schemas/common";

/**
 * Payload contract for every job type. Imported by both the app (to validate before enqueueing) and the worker
 * (to validate again before running), so the two can never drift apart.
 */
export const JOB_TYPES = ["notifications.sync", "ai.insight", "export.report", "restore.backup", "account.delete"] as const;
export type JobType = (typeof JOB_TYPES)[number];

export const AI_KINDS = ["monthly_analysis", "savings_tips", "forecast", "weekly_summary", "monthly_summary"] as const;

export const jobPayloadSchemas = {
  // The language the user is reading now (the app's language cookie), so advice written in the background matches it.
  "notifications.sync": z.object({ locale: localeSchema.optional() }).strict(),
  "ai.insight": z.object({ kind: z.enum(AI_KINDS), locale: localeSchema }).strict(),
  "export.report": z.object({ format: z.enum(["csv", "xlsx", "pdf"]), from: isoDateSchema, to: isoDateSchema }).strict(),
  // Storage object path of the already-validated backup file: <user id>/<uuid>.json
  "restore.backup": z.object({ path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.json$/i) }).strict(),
  // Deliberately empty: the account to delete is the job owner, never something a payload can name.
  "account.delete": z.object({}).strict(),
} as const satisfies Record<JobType, z.ZodType>;

export type JobPayload<T extends JobType> = z.infer<(typeof jobPayloadSchemas)[T]>;

/** What a client sees when polling a job. Results are validated per type in the worker; here it is opaque JSON. */
export const jobStatusSchema = z.enum(["queued", "running", "succeeded", "failed"]);
export type JobStatus = z.infer<typeof jobStatusSchema>;
