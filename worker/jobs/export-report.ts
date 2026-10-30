import { randomUUID } from "node:crypto";
import { getExportRows } from "../../src/lib/data/report-data";
import { requireUser } from "../../src/lib/data/session";
import { exportFilename, generateExport } from "../../src/lib/export/generate";
import { jobPayloadSchemas } from "../../src/lib/jobs/schemas";
import { exportResultSchema } from "../../src/lib/schemas/jobs-results";
import { defineHandler } from "./types";

/** Builds the user's CSV/Excel/PDF and stores it in their private folder of the `exports` bucket (deleted after 24 h). */
export const exportReport = defineHandler({
  payload: jobPayloadSchemas["export.report"],
  result: exportResultSchema,
  timeoutMs: 180_000,
  async run(_ctx, { format, from, to }) {
    const { supabase, user } = await requireUser();
    const rows = await getExportRows({ from, to });
    const { data: profile } = await supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle();
    const file = await generateExport(format, rows, { from, to }, { owner: profile?.full_name ?? undefined });

    const path = `${user.id}/${randomUUID()}.${file.ext}`;
    const { error } = await supabase.storage.from("exports").upload(path, file.buffer, { contentType: file.contentType });
    if (error) throw new Error(`upload failed: ${error.message}`); // retryable

    await supabase.rpc("write_audit", { p_event: "export", p_meta: { format, rows: rows.length } });
    return { path, filename: exportFilename(format, { from, to }), bytes: file.buffer.length, rows: rows.length };
  },
});
