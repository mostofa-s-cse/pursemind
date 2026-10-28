import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { exportResultSchema } from "@/lib/schemas/jobs-results";
import { idSchema } from "@/lib/schemas/common";

export const runtime = "nodejs";

/** Redirects to a short-lived signed URL for a finished export. Only the job's owner can get one (RLS on jobs + folder-scoped storage). */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { data: job } = await supabase.from("jobs").select("type, status, result").eq("id", id.data).maybeSingle();
  const result = job?.type === "export.report" && job.status === "succeeded" ? exportResultSchema.safeParse(job.result) : null;
  if (!result?.success || !result.data.path.startsWith(`${user.id}/`)) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const { data, error } = await supabase.storage.from("exports").createSignedUrl(result.data.path, 60, { download: result.data.filename });
  if (error || !data) return NextResponse.json({ error: "expired" }, { status: 410 });
  return NextResponse.redirect(data.signedUrl, { status: 302, headers: { "Cache-Control": "no-store" } });
}
