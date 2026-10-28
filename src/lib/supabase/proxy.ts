import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

const PUBLIC_PATHS = ["/login", "/signup", "/auth", "/api/health"];

/**
 * Refreshes the auth session, gates every non-public route, and forwards `requestHeaders`
 * (CSP nonce etc.) to the app. Returns the response plus the verified user so the caller can
 * apply per-user rate limits without a second auth round trip.
 */
export async function updateSession(request: NextRequest, requestHeaders: Headers) {
  const forward = () => NextResponse.next({ request: { headers: requestHeaders } });
  let response = forward();

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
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

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    if (request.method === "GET") url.searchParams.set("next", pathname);
    return { response: NextResponse.redirect(url), user: null };
  }

  if (user && (pathname === "/login" || pathname === "/signup" || pathname === "/")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return { response: NextResponse.redirect(url), user };
  }

  response.headers.set("Cache-Control", "private, no-store");
  return { response, user };
}
