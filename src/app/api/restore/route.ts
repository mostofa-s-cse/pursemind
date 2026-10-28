import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
const MAX_BYTES = 25 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: allowed } = await supabase.rpc("check_rate_limit", { p_key: "restore", p_limit: 5, p_window_seconds: 3600 });
  if (allowed === false) return NextResponse.json({ error: "rate_limited" }, { status: 429 });

  const text = await request.text();
  if (text.length > MAX_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "invalid_file" }, { status: 400 });
  }
  if (!payload || typeof payload !== "object" || (payload as { app?: string }).app !== "hisabai") {
    return NextResponse.json({ error: "invalid_file" }, { status: 400 });
  }

  const { data, error } = await supabase.rpc("restore_backup", { p: payload as never });
  if (error) return NextResponse.json({ error: "restore_failed" }, { status: 422 });
  return NextResponse.json({ ok: true, counts: data });
}
