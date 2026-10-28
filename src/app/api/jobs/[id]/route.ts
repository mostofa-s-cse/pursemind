import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { toPublicJob } from "@/lib/jobs/public";
import { idSchema } from "@/lib/schemas/common";

export const runtime = "nodejs";

/** Job status for polling. Row level security means a user can only ever read their own jobs. */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = idSchema.safeParse((await params).id);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const supabase = await createClient();
  const { data, error } = await supabase.from("jobs").select("id, type, status, result, error, attempts").eq("id", id.data).maybeSingle();
  const job = error ? null : toPublicJob(data);
  if (!job) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json(job, { headers: { "Cache-Control": "no-store" } });
}
