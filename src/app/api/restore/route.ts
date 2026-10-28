import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/security/audit";
import { assertSameOrigin } from "@/lib/security/origin";
import { rateLimit, tooManyRequests } from "@/lib/security/rate-limit";

export const runtime = "nodejs";
const MAX_BYTES = 25 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const csrf = assertSameOrigin(request);
  if (csrf) return csrf;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const limited = await rateLimit("restore", user.id);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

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
  await audit("restore", { transactions: (data as { transactions?: number } | null)?.transactions ?? 0 });
  return NextResponse.json({ ok: true, counts: data });
}
