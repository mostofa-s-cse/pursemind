import { getSettings } from "@/lib/settings";
import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { drainSoon } from "@/lib/jobs/serverless";
import { backupSchema } from "@/lib/schemas/api";
import { assertSameOrigin } from "@/lib/security/origin";
import { rateLimit, tooManyRequests } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 300; // the job runs after the response, inside this limit (see lib/jobs/serverless.ts)
const MAX_BYTES = 25 * 1024 * 1024;

/**
 * Validates the uploaded backup, parks the validated copy in private storage and enqueues the restore (202).
 * Restoring wipes and rebuilds the user's data, which can take a while on big accounts, so the worker runs it.
 */
export async function POST(request: NextRequest) {
  const csrf = assertSameOrigin(request);
  if (csrf) return csrf;
  const settings = await getSettings();
  if (!settings.features.restore) return NextResponse.json({ error: "feature_disabled" }, { status: 503 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const limited = await rateLimit("restore", user.id, settings.rate_limits.restore_per_hour);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_file" }, { status: 400 });
  }
  const backup = backupSchema.safeParse(payload);
  if (!backup.success) {
    return NextResponse.json({ error: "invalid_file", issues: backup.error.issues.slice(0, 5).map((i) => `${i.path.slice(0, 3).join(".")}: ${i.message}`) }, { status: 400 });
  }

  // The validated copy (unknown keys stripped) is what gets stored and later restored.
  const path = `${user.id}/${randomUUID()}.json`;
  const upload = await supabase.storage.from("imports").upload(path, JSON.stringify(backup.data), { contentType: "application/json" });
  if (upload.error) return NextResponse.json({ error: "storage_failed" }, { status: 500 });

  const queued = await enqueueJob("restore.backup", { path }, { dedupeKey: `restore:${user.id}` });
  if (!queued.ok) {
    await supabase.storage.from("imports").remove([path]);
    const status = queued.reason === "overloaded" ? 503 : queued.reason === "busy" ? 429 : 500;
    return NextResponse.json({ error: queued.reason }, { status, headers: queued.reason === "overloaded" ? { "Retry-After": "30" } : undefined });
  }
  drainSoon();
  return NextResponse.json({ jobId: queued.jobId }, { status: 202, headers: { "Cache-Control": "no-store" } });
}
