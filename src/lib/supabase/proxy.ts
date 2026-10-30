import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import type { Database } from "@/types/database";

// "/preview" holds temporary landing-page design previews; remove it with src/app/preview once a design is chosen.
const PUBLIC_PATHS = ["/", "/login", "/signup", "/forgot-password", "/terms", "/privacy", "/auth", "/api/health", "/preview"];

/** True when the token claims to be issued more than `toleranceSec` in the future relative to `nowSec`. */
export function isFutureToken(token: string | undefined, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 30): boolean {
  const iat = jwtIssuedAt(token);
  return iat !== null && iat > nowSec + toleranceSec;
}

/** `iat` (seconds) from a JWT payload, or null when it can't be read. No signature check: caller already verified the user. */
export function jwtIssuedAt(token: string | undefined): number | null {
  try {
    const payload = JSON.parse(Buffer.from(token?.split(".")[1] ?? "", "base64url").toString("utf8")) as { iat?: unknown };
    return typeof payload.iat === "number" ? payload.iat : null;
  } catch {
    return null;
  }
}

/**
 * Refreshes the auth session, gates every non-public route, and forwards `requestHeaders`
 * (CSP nonce etc.) to the app. Returns the response plus the verified user so the caller can
 * apply per-user rate limits without a second auth round trip. The Supabase client is returned too, so the caller can ask the database about the user's role.
 */
export async function updateSession(request: NextRequest, requestHeaders: Headers) {
  const forward = () => NextResponse.next({ request: { headers: requestHeaders } });
  let response = forward();

  const supabase = createServerClient<Database>(
    env().NEXT_PUBLIC_SUPABASE_URL,
    env().NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          // request.cookies.set rewrote the cookie header on `request`; keep our forwarded copy in step.
          requestHeaders.set("cookie", request.headers.get("cookie") ?? "");
          response = forward();
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  // getUser() revalidates the token with the auth server; never trust getSession() here.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // A token minted "in the future" (clock stepped back, skewed host) is rejected by PostgREST on every query.
  // Treat it as no session so the user lands on /login instead of an error loop. Sanity check only: the user
  // was already verified with the auth server above.
  let skewed = false;
  if (user) {
    const { data } = await supabase.auth.getSession();
    skewed = isFutureToken(data.session?.access_token);
    if (skewed) await supabase.auth.signOut();
  }
  const activeUser = skewed ? null : user;

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!activeUser && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (request.method === "GET") url.searchParams.set("next", pathname);
    return { response: NextResponse.redirect(url), user: null, supabase };
  }

  // Two-step sign-in: an account with an authenticator app reaches nothing private until the code is entered.
  // The flag comes from the session token, so this costs no network call.
  if (activeUser && !isPublic) {
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel === "aal1" && aal.nextLevel === "aal2") {
      const url = request.nextUrl.clone();
      url.pathname = "/login/mfa";
      url.search = "";
      if (request.method === "GET") url.searchParams.set("next", pathname);
      return { response: NextResponse.redirect(url), user: activeUser, supabase };
    }
  }

  if (activeUser && (pathname === "/login" || pathname === "/signup" || pathname === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return { response: NextResponse.redirect(url), user: activeUser, supabase };
  }

  response.headers.set("Cache-Control", "private, no-store");
  return { response, user: activeUser, supabase };
}
