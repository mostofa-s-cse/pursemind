import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authCallbackSchema } from "@/lib/schemas/api";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const parsed = authCallbackSchema.safeParse({ code: searchParams.get("code") });

  if (parsed.success) {
    const code = parsed.data.code;
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/dashboard`);
  }
  return NextResponse.redirect(`${origin}/login`);
}
