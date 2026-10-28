import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/** Liveness + database reachability for uptime checks. Public, reveals nothing sensitive. */
export async function GET() {
  const started = Date.now();
  let db = false;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("health");
    db = !error && data === 1;
  } catch {
    db = false;
  }
  return NextResponse.json(
    { status: db ? "ok" : "degraded", db, ms: Date.now() - started },
    { status: db ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
