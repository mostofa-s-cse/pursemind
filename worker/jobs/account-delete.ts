import { z } from "zod";
import { jobPayloadSchemas } from "../../src/lib/jobs/schemas";
import { defineHandler } from "./types";

const BUCKETS = ["receipts", "exports", "imports", "avatars"] as const;

/**
 * Permanently deletes the job owner's account: their stored files first, then the auth user, whose deletion cascades
 * through every table (profile, accounts, transactions, budgets, goals, debts, jobs, audit trail...). Safe to retry:
 * file removal is idempotent and a retry after the user is already gone has nothing left to do.
 * The target is always ctx.userId (the job's owner), never anything from the payload.
 */
export const accountDelete = defineHandler({
  payload: jobPayloadSchemas["account.delete"],
  result: z.object({ deleted: z.literal(true) }),
  timeoutMs: 300_000,
  async run({ userId, admin }) {
    for (const bucket of BUCKETS) {
      const store = admin.storage.from(bucket);
      // Files live under <user id>/ ; remove in pages until the folder is empty.
      for (let page = 0; page < 200; page++) {
        const { data: files, error } = await store.list(userId, { limit: 1000 });
        if (error) throw new Error(`could not list ${bucket}: ${error.message}`);
        const names = (files ?? []).filter((f) => f.id).map((f) => `${userId}/${f.name}`);
        if (names.length === 0) break;
        const { error: removeError } = await store.remove(names);
        if (removeError) throw new Error(`could not remove files from ${bucket}: ${removeError.message}`);
      }
    }

    const { error } = await admin.auth.admin.deleteUser(userId);
    if (error && !/not found/i.test(error.message)) throw new Error(`could not delete user: ${error.message}`);
    return { deleted: true as const };
  },
});
