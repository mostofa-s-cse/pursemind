import type { JobType } from "../queue";
import { aiInsight } from "./ai-insight";
import { notificationsSync } from "./notifications-sync";
import type { AnyHandler } from "./types";

/** Every job type the queue accepts needs a handler here; startup warns about any that are missing. */
export const handlers: Partial<Record<JobType, AnyHandler>> = {
  "notifications.sync": notificationsSync,
  "ai.insight": aiInsight,
};
