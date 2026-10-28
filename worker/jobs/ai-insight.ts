import { z } from "zod";
import { AiError } from "../../src/lib/ai/claude";
import { generateInsight } from "../../src/lib/ai/insight";
import { jobPayloadSchemas } from "../../src/lib/jobs/schemas";
import { PermanentError } from "../errors";
import { defineHandler } from "./types";

/**
 * Claude insight for one user. Expected, non-retryable outcomes (no data, refusal, AI not configured) become permanent
 * failures with a short code the UI can translate. Rate limits and upstream errors are retried with backoff.
 */
export const aiInsight = defineHandler({
  payload: jobPayloadSchemas["ai.insight"],
  result: z.object({ id: z.uuid(), createdAt: z.string(), content: z.string(), kind: z.string() }),
  timeoutMs: 150_000,
  async run(_ctx, payload) {
    try {
      return await generateInsight(payload.kind, payload.locale);
    } catch (e) {
      if (e instanceof AiError && ["not_enough_data", "refused", "not_configured"].includes(e.code)) throw new PermanentError(e.code);
      throw e;
    }
  },
});
