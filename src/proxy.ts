import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { buildCsp } from "@/lib/security/csp";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/security/rate-limit";

const AUTH_PATHS = ["/login", "/signup"];

/**
 * Edge of the app, in this order: global per-IP limit, stricter limit on auth submissions,
 * session refresh + route gate, per-user write limit, CSP nonce + security headers.
 */
export async function proxy(request: NextRequest) {
  const ip = clientIp(request.headers);
  const { pathname } = request.nextUrl;
  const isWrite = request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS";

  const global = await rateLimit("global", ip);
  if (!global.ok) return tooManyRequests(global.retryAfter);

  if (isWrite && AUTH_PATHS.includes(pathname)) {
    const auth = await rateLimit("auth", ip);
    if (!auth.ok) return tooManyRequests(auth.retryAfter);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const { response, user } = await updateSession(request, requestHeaders);

  // Per-user write limit covers server actions and mutating API routes in one place.
  if (isWrite && user) {
    const write = await rateLimit("write", user.id);
    if (!write.ok) return tooManyRequests(write.retryAfter);
  }

  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
