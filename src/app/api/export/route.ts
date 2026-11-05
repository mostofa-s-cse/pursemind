import { getSettings } from "@/lib/settings";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { today } from "@/lib/dates";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { drainSoon } from "@/lib/jobs/serverless";
import { exportQuerySchema } from "@/lib/schemas/api";
import { assertSameOrigin } from "@/lib/security/origin";
import { rateLimit, tooManyRequests } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const maxDuration = 300; // the job runs after the response, inside this limit (see lib/jobs/serverless.ts)

/**
 * Starts an export job (202). Building a large CSV/Excel/PDF is slow and memory hungry, so the worker does it and
 * stores the file privately; the client polls /api/jobs/:id and then downloads from /api/jobs/:id/download.
 */
export async function POST(request: NextRequest) {
  const csrf = assertSameOrigin(request);
  if (csrf) return csrf;
  const settings = await getSettings();
  if (!settings.features.export) return NextResponse.json({ error: "feature_disabled" }, { status: 503 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const limited = await rateLimit("export", user.id, settings.rate_limits.export_per_hour);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const body = exportQuerySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "bad_request", issues: body.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`) }, { status: 400 });
  const from = body.data.from ?? `${today().slice(0, 4)}-01-01`;
  const to = body.data.to ?? today();

  const queued = await enqueueJob("export.report", { format: body.data.format, from, to }, { dedupeKey: `export:${user.id}:${body.data.format}` });
  if (queued.ok) {
    drainSoon();
    return NextResponse.json({ jobId: queued.jobId }, { status: 202, headers: { "Cache-Control": "no-store" } });
  }

  const status = queued.reason === "overloaded" ? 503 : queued.reason === "busy" ? 429 : queued.reason === "invalid" ? 400 : 500;
  return NextResponse.json({ error: queued.reason }, { status, headers: queued.reason === "overloaded" ? { "Retry-After": "30" } : undefined });
}
