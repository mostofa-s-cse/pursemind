import type { JobType } from "../queue";
import { accountDelete } from "./account-delete";
import { aiInsight } from "./ai-insight";
import { exportReport } from "./export-report";
import { notificationsSync } from "./notifications-sync";
import { restoreBackup } from "./restore-backup";
import type { AnyHandler } from "./types";

/** Every job type the queue accepts needs a handler here; startup warns about any that are missing. */
export const handlers: Partial<Record<JobType, AnyHandler>> = {
  "notifications.sync": notificationsSync,
  "ai.insight": aiInsight,
  "export.report": exportReport,
  "restore.backup": restoreBackup,
  "account.delete": accountDelete,
};
