import "server-only";
import { env } from "@/lib/env";

/**
 * Cloudflare Turnstile verification. Enforced only when TURNSTILE_SECRET_KEY is set, so local
 * development works without it; production must set both the site key and the secret.
 */
export const turnstileEnabled = () => !!env().TURNSTILE_SECRET_KEY;

export async function verifyTurnstile(token: string | undefined, ip: string): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  if (!token) return false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: env().TURNSTILE_SECRET_KEY!, response: token, ...(ip !== "unknown" ? { remoteip: ip } : {}) }),
      signal: AbortSignal.timeout(5000),
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false; // fail closed: an unreachable verifier must not become a bypass
  }
}
