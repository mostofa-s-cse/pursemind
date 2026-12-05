import { z } from "zod";
import { syncNotifications } from "../../src/lib/data/notifications";
import { jobPayloadSchemas } from "../../src/lib/jobs/schemas";
import { defineHandler } from "./types";

/** Recomputes budget, bill, debt and goal alerts for one user. Idempotent: notifications are keyed by dedupe_key. */
export const notificationsSync = defineHandler({
  payload: jobPayloadSchemas["notifications.sync"],
  result: z.object({ ok: z.literal(true) }),
  timeoutMs: 30_000,
  async run(_ctx, payload) {
    await syncNotifications(payload.locale);
    return { ok: true as const };
  },
});
