import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { authCallbackSchema } from "@/lib/schemas/api";
import { safePathSchema } from "@/lib/schemas/common";
import { mfaState } from "@/features/auth/mfa";
import { audit } from "@/lib/security/audit";

/**
 * Landing point of the sign-up confirmation email. By the time the browser arrives with a `code`, the auth server has
 * already marked the address as confirmed, so the person is told so and asked to sign in; no session is kept. (The
 * code is still exchanged, so a link opened in the same browser leaves no half-made session behind: it is signed out
 * again at once.) A code from "Continue with Google" is different: it is a real sign-in, so that session is kept and
 * the person goes to the app (or to the two-step code page). The auth server can send it here when it falls back to
 * the Site URL instead of the requested callback address. Expired or malformed links go to the "link no longer valid" message instead.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const parsed = authCallbackSchema.safeParse({ code: searchParams.get("code") });
  if (!parsed.success) return NextResponse.redirect(`${origin}/login?link=invalid`);

  const supabase = await createClient();
  // The exchange can fail when the link is opened in another browser (the PKCE verifier lives in the first one) or a
  // second time; the address is confirmed either way, so that is not an error for the person.
  const { error } = await supabase.auth.exchangeCodeForSession(parsed.data.code);
  if (!error) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const provider = user?.app_metadata?.provider;
    if (provider && provider !== "email") {
      const next = safePathSchema.catch("/dashboard").parse(searchParams.get("next") ?? "/dashboard");
      await audit("login");
      if ((await mfaState(supabase)).needsCode) return NextResponse.redirect(`${origin}/login/mfa?next=${encodeURIComponent(next)}`);
      return NextResponse.redirect(`${origin}${next}`);
    }
    await supabase.auth.signOut({ scope: "local" });
  }
  return NextResponse.redirect(`${origin}/login?confirmed=1`);
}
