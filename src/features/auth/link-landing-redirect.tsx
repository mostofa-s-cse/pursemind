"use client";

import { useEffect } from "react";

/**
 * Email links can reach the home page with the result in the URL fragment (`#access_token=...&type=signup` or
 * `#error=access_denied&error_code=otp_expired`), which the server never sees. Phone mail apps open the link in an
 * in-app browser or let a link scanner open it first, so this is the common mobile case. Send the person to the
 * sign-in page with the matching message instead of leaving them on the landing page.
 */
export function LinkLandingRedirect() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    for (const [k, v] of new URLSearchParams(window.location.search)) if (!params.has(k)) params.set(k, v);
    if (params.has("error") || params.has("error_code")) {
      // An expired or already-used signup link usually means a mail scanner opened it first; the address is confirmed.
      window.location.replace("/login?link=invalid");
    } else if (params.has("access_token") || params.get("type") === "signup") {
      window.location.replace("/login?confirmed=1");
    }
    // Back button after signing in restores this page from the browser's back-forward cache with no request, so the
    // server never gets to send a signed-in person to the dashboard. Reload it so the server decides.
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onShow);
    return () => window.removeEventListener("pageshow", onShow);
  }, []);
  return null;
}
