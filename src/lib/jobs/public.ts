import { z } from "zod";
import { jobStatusSchema } from "./schemas";

/** Failure reasons that are safe and useful to show to the user. Anything else is reported as a generic failure. */
export const PUBLIC_ERROR_CODES = ["not_enough_data", "refused", "not_configured", "rate_limited", "invalid_file", "restore_failed"] as const;

const rowSchema = z.object({
  id: z.uuid(),
  type: z.string(),
  status: jobStatusSchema,
  result: z.unknown().nullable(),
  error: z.string().nullable(),
  attempts: z.number().int(),
});

export type PublicJob = {
  id: string;
  type: string;
  status: z.infer<typeof jobStatusSchema>;
  attempts: number;
  result?: unknown;
  errorCode?: (typeof PUBLIC_ERROR_CODES)[number] | "failed";
};

/** What the browser may see about a job: status, the result when it succeeded, and a vetted error code (never raw error text). */
export function toPublicJob(raw: unknown): PublicJob | null {
  const row = rowSchema.safeParse(raw);
  if (!row.success) return null;
  const { id, type, status, result, error, attempts } = row.data;
  const out: PublicJob = { id, type, status, attempts };
  if (status === "succeeded") out.result = result;
  if (status === "failed") out.errorCode = (PUBLIC_ERROR_CODES as readonly string[]).includes(error ?? "") ? (error as PublicJob["errorCode"]) : "failed";
  return out;
}
