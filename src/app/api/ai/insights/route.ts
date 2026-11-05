import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { guardAi, localeFrom } from "@/lib/ai/guard";
import { enqueueJob } from "@/lib/jobs/enqueue";
import { drainSoon } from "@/lib/jobs/serverless";
import { AI_KINDS } from "@/lib/jobs/schemas";

export const runtime = "nodejs";
export const maxDuration = 300; // the job runs after the response, inside this limit (see lib/jobs/serverless.ts)

const body = z.object({ kind: z.enum(AI_KINDS) });

/**
 * Starts an insight job and returns immediately (202). The Claude call can take a minute or two, so it runs in the
 * background worker; clients poll GET /api/jobs/:id for the result.
 */
export async function POST(request: NextRequest) {
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });

  const guard = await guardAi(request, "ai");
  if (guard.error) return guard.error;
  const { user } = guard;

  const locale = localeFrom(request.cookies.get("i18next")?.value);
  const queued = await enqueueJob("ai.insight", { kind: parsed.data.kind, locale }, { dedupeKey: `ai:${user.id}:${parsed.data.kind}` });
  if (queued.ok) {
    drainSoon();
    return NextResponse.json({ jobId: queued.jobId }, { status: 202, headers: { "Cache-Control": "no-store" } });
  }

  const status = queued.reason === "overloaded" ? 503 : queued.reason === "busy" ? 429 : queued.reason === "invalid" ? 400 : 500;
  return NextResponse.json({ error: queued.reason }, { status, headers: queued.reason === "overloaded" ? { "Retry-After": "30" } : undefined });
}
