import type { SupabaseClient } from "@supabase/supabase-js";
import { log } from "./log";

export const TRANSIENT_BUCKETS = ["exports", "imports"] as const;
export const isExpired = (createdAt: string | null | undefined, nowMs: number, maxAgeMs: number) => {
  const t = createdAt ? Date.parse(createdAt) : NaN;
  return Number.isFinite(t) && nowMs - t > maxAgeMs;
};

/**
 * Deletes generated exports and uploaded backups older than `maxAgeMs`. Runs with the service role because it spans
 * every user's folder; it only lists and removes inside the two transient buckets. Receipts are never touched.
 */
export async function cleanupTransientFiles(admin: SupabaseClient, maxAgeMs = 24 * 3600 * 1000, now = Date.now()): Promise<number> {
  let removed = 0;
  for (const bucket of TRANSIENT_BUCKETS) {
    const store = admin.storage.from(bucket);
    const { data: folders, error } = await store.list("", { limit: 1000 });
    if (error) {
      log("warn", "cleanup: cannot list bucket", { bucket, error: error.message });
      continue;
    }
    for (const folder of folders ?? []) {
      if (folder.id) continue; // a loose file at the root, not a user folder
      const { data: files } = await store.list(folder.name, { limit: 1000 });
      const old = (files ?? []).filter((f) => f.id && isExpired(f.created_at, now, maxAgeMs)).map((f) => `${folder.name}/${f.name}`);
      if (old.length === 0) continue;
      const { error: removeError } = await store.remove(old);
      if (removeError) log("warn", "cleanup: remove failed", { bucket, error: removeError.message });
      else removed += old.length;
    }
  }
  return removed;
}
