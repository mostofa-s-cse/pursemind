/**
 * Calling a server action over a bad connection or while the server is failing makes the call throw instead of
 * returning `{ ok: false }`. In a transition that would replace the whole page with the error screen, so every
 * client-side call goes through `guard`, which turns the throw into the usual failure result with a translatable key.
 */

export type NetFailure = { ok: false; error: "common:errors.offline" | "common:errors.server" | "common:errors.sessionExpired"; fieldErrors?: undefined; data?: undefined };

const NETWORK_MESSAGE = /failed to fetch|fetch failed|load failed|networkerror|network request failed|network error|err_internet|err_network|aborted/i;

/** True when the browser is offline, or the error looks like the request never reached the server. */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
  return NETWORK_MESSAGE.test(message);
}

/** Redirects and not-found signals are control flow, not failures: let the framework handle them. */
const isControlFlow = (error: unknown) => typeof (error as { digest?: unknown })?.digest === "string" && /^NEXT_(REDIRECT|NOT_FOUND|HTTP_ERROR_FALLBACK)/.test((error as { digest: string }).digest);

export const netFailure = (error: unknown): NetFailure => ({ ok: false, error: isNetworkError(error) ? "common:errors.offline" : "common:errors.server" });

/** True when `guard` produced the failure (the call threw), as opposed to the action returning one. */
export const isNetFailure = (res: unknown): res is NetFailure => (res as NetFailure | undefined)?.ok === false && typeof (res as NetFailure).error === "string" && (res as NetFailure).error.startsWith("common:errors.");

/**
 * An expired or deleted session makes the proxy answer a server-action POST with a redirect to /login, which the
 * client reports as "unexpected response". Ask a protected page whether we are signed out before blaming the server.
 */
async function sessionExpired(error: unknown): Promise<boolean> {
  if (!/unexpected response/i.test(error instanceof Error ? error.message : "")) return false;
  try {
    const probe = await fetch("/dashboard", { method: "HEAD", redirect: "manual", cache: "no-store" });
    return probe.type === "opaqueredirect" || probe.status === 401;
  } catch {
    return false;
  }
}

export async function guard<T>(call: () => Promise<T>): Promise<T | NetFailure> {
  try {
    return await call();
  } catch (error) {
    if (isControlFlow(error)) throw error;
    console.warn("[action failed]", error instanceof Error ? error.message : error);
    if (await sessionExpired(error)) {
      // Give the message a moment to be read, then go to sign-in and come back here afterwards.
      // A full page load on purpose: it drops all client state that belonged to the dead session.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      setTimeout(() => window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`), 1800);
      return { ok: false, error: "common:errors.sessionExpired" };
    }
    return netFailure(error);
  }
}

/** Job/fetch failure codes that mean "no connection" or "server problem"; the UI shows the shared `common:errors.*` text for them. */
export const NET_CODES: ReadonlySet<string> = new Set(["offline", "server"]);
