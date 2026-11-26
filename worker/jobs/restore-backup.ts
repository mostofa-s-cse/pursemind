import { backupSchema } from "../../src/lib/schemas/api";
import { requireUser } from "../../src/lib/data/session";
import { jobPayloadSchemas } from "../../src/lib/jobs/schemas";
import { restoreResultSchema } from "../../src/lib/schemas/jobs-results";
import { sealMarkers } from "../../src/lib/data/seal-markers";
import { sealNoteMarkers } from "../../src/lib/data/notes-seal";
import { PermanentError } from "../errors";
import { defineHandler } from "./types";

/**
 * Restores an uploaded backup. The file is validated again here (storage is not trusted), then handed to the atomic SQL
 * restore function running as the job's owner, and finally every amount is encrypted (sealMarkers). Re-running after a crash is safe: the function wipes and rebuilds.
 */
export const restoreBackup = defineHandler({
  payload: jobPayloadSchemas["restore.backup"],
  result: restoreResultSchema,
  timeoutMs: 600_000,
  async run(_ctx, { path }) {
    const { supabase, user } = await requireUser();
    if (!path.startsWith(`${user.id}/`)) throw new PermanentError("forbidden");

    const { data: blob, error: downloadError } = await supabase.storage.from("imports").download(path);
    if (downloadError || !blob) throw new PermanentError("backup file missing");

    let json: unknown;
    try {
      json = JSON.parse(await blob.text());
    } catch {
      throw new PermanentError("invalid_file");
    }
    const backup = backupSchema.safeParse(json);
    if (!backup.success) throw new PermanentError("invalid_file");

    const { data, error } = await supabase.rpc("restore_backup", { p: backup.data as never });
    if (error) throw new PermanentError("restore_failed"); // the SQL function is atomic: nothing was changed

    // The restore left 'plain:<paisa>' markers for every amount (Postgres has no key); replace them with ciphertext now.
    // If this fails the job is retried, and the restore (wipe and rebuild) simply runs again.
    await sealMarkers(supabase);
    await sealNoteMarkers(supabase); // note titles and bodies carry markers too

    await supabase.storage.from("imports").remove([path]);
    await supabase.rpc("write_audit", { p_event: "restore", p_meta: { transactions: (data as { transactions?: number } | null)?.transactions ?? 0 } });
    return restoreResultSchema.parse(data);
  },
});
