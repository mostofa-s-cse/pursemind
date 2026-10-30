import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { buildCsp } from "@/lib/security/csp";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/security/rate-limit";
import { getSettings, isMaintenanceExempt } from "@/lib/settings";

const AUTH_PATHS = ["/login", "/signup"];

/**
 * Edge of the app, in this order: global per-IP limit, stricter limit on auth submissions,
 * session refresh + route gate, maintenance (read-only) mode, per-user write limit, CSP nonce + security headers.
 */
export async function proxy(request: NextRequest) {
  const ip = clientIp(request.headers);
  const { pathname } = request.nextUrl;
  const isWrite = request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS";

  const { rate_limits } = await getSettings();
  const global = await rateLimit("global", ip, rate_limits.global_per_min);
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

  const { response, user, supabase } = await updateSession(request, requestHeaders);

  // Maintenance mode: signed-in users can look but not change anything, except support and admin (so they can switch
  // it off again). Sign-in, auth links, health checks and the admin area stay reachable. Costs nothing when it is off.
  if (isWrite && user && !isMaintenanceExempt(pathname) && (await getSettings()).maintenance.enabled) {
    const { data: staff } = await supabase.rpc("is_support");
    if (!staff) return Response.json({ error: "maintenance" }, { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
  }

  // Per-user write limit covers server actions and mutating API routes in one place.
  if (isWrite && user) {
    const write = await rateLimit("write", user.id, rate_limits.write_per_min);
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
