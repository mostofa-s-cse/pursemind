import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authCallbackSchema } from "@/lib/schemas/api";
import { mfaState } from "@/features/auth/mfa";
import { audit } from "@/lib/security/audit";
import { safePathSchema } from "@/lib/schemas/common";

/** Landing point for email links (sign-up confirmation, password recovery): exchanges the code for a session. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const parsed = authCallbackSchema.safeParse({ code: searchParams.get("code") });
  // Only same-site relative paths are honoured, so this can't be turned into an open redirect.
  const next = safePathSchema.catch("/dashboard").parse(searchParams.get("next") ?? "/dashboard");

  if (parsed.success) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(parsed.data.code);
    if (!error) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      // "Continue with Google" arrives here too: record the sign-in and ask for the authenticator code when one is set up.
      if (user?.app_metadata?.provider && user.app_metadata.provider !== "email") {
        await audit("login");
        if ((await mfaState(supabase)).needsCode) return NextResponse.redirect(`${origin}/login/mfa?next=${encodeURIComponent(next)}`);
      }
      return NextResponse.redirect(`${origin}${next}`);
    }
  }
  // Expired or already-used link
  return NextResponse.redirect(`${origin}/login?link=invalid`);
}
