import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { backupSchema } from "@/lib/schemas/api";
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
  const backup = backupSchema.safeParse(payload);
  if (!backup.success) {
    return NextResponse.json(
      { error: "invalid_file", issues: backup.error.issues.slice(0, 5).map((i) => `${i.path.slice(0, 3).join(".")}: ${i.message}`) },
      { status: 400 },
    );
  }

  // The validated copy (unknown keys stripped) is what reaches the database.
  const { data, error } = await supabase.rpc("restore_backup", { p: backup.data as never });
  if (error) return NextResponse.json({ error: "restore_failed" }, { status: 422 });
  await audit("restore", { transactions: (data as { transactions?: number } | null)?.transactions ?? 0 });
  return NextResponse.json({ ok: true, counts: data });
}
