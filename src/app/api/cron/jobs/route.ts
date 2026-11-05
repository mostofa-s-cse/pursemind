import { NextResponse, type NextRequest } from "next/server";
import { isCronAuthorized } from "@/lib/jobs/cron-auth";
import { runMaintenance } from "@/lib/jobs/serverless";

export const runtime = "nodejs";
export const maxDuration = 300;

/**
 * Daily safety net (Vercel Cron, see vercel.json): runs anything still queued, posts due recurring transactions,
 * seals leftover amount markers and clears expired export files. Only Vercel Cron may call it: it sends
 * `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  if (!isCronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  try {
    return NextResponse.json({ ok: true, ...(await runMaintenance()) }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e).slice(0, 200) }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
