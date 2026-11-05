import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";
import { buildCsp } from "@/lib/security/csp";
import { limitsByIp } from "@/lib/security/ip-limit";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/security/rate-limit";
import { getSettings, isMaintenanceExempt } from "@/lib/settings";

const AUTH_PATHS = ["/login", "/signup"];

/**
 * Edge of the app: global per-IP limit, stricter limit on auth submissions and the session refresh + route gate (all
 * started together), then maintenance (read-only) mode and the per-user write limit, CSP nonce + security headers.
 */
export async function proxy(request: NextRequest) {
  const ip = clientIp(request.headers);
  const { pathname } = request.nextUrl;
  const isWrite = request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS";

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = buildCsp(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  // Everything below that talks to the network starts at once: the settings (cached for 30 s), the auth-form limit and
  // the session check do not depend on each other. The session check is local (the token is verified against public
  // keys), so a signed-in page view makes no network call here at all.
  const settingsP = getSettings();
  // A visitor with no language of their own gets the admin's default (Settings > Site defaults). It is added to this
  // request only and never saved in the browser, so the cookie that exists is always the person's own choice (the
  // language switch writes it) and a later change of the default reaches everyone who has not chosen.
  const defaultLanguage = request.cookies.has("i18next") ? undefined : (await settingsP).defaults.language;
  if (defaultLanguage) requestHeaders.set("cookie", [request.headers.get("cookie"), `i18next=${defaultLanguage}`].filter(Boolean).join("; "));
  const [{ rate_limits }, auth, { response, user, supabase }] = await Promise.all([
    settingsP,
    isWrite && AUTH_PATHS.includes(pathname) ? rateLimit("auth", ip) : null,
    updateSession(request, requestHeaders),
  ]);
  // Per-IP limit only for visitors who are not signed in (see limitsByIp).
  if (limitsByIp({ signedIn: !!user })) {
    const global = await rateLimit("global", ip, rate_limits.global_per_min);
    if (!global.ok) return tooManyRequests(global.retryAfter);
  }
  if (auth && !auth.ok) return tooManyRequests(auth.retryAfter);

  if (isWrite && user) {
    // Maintenance mode: signed-in users can look but not change anything, except support and admin (so they can switch
    // it off again). Sign-in, auth links, health checks and the admin area stay reachable. Costs nothing when it is off.
    const checkMaintenance = !isMaintenanceExempt(pathname) && (await settingsP).maintenance.enabled;
    // Per-user write limit covers server actions and mutating API routes in one place; it runs alongside the role check.
    const [write, staff] = await Promise.all([
      rateLimit("write", user.id, rate_limits.write_per_min),
      checkMaintenance ? supabase.rpc("is_support").then((r) => r.data) : true,
    ]);
    if (!staff) return Response.json({ error: "maintenance" }, { status: 503, headers: { "Retry-After": "60", "Cache-Control": "no-store" } });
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
