import { timingSafeEqual } from "node:crypto";

/**
 * Vercel Cron calls a route with `Authorization: Bearer <CRON_SECRET>` when that environment variable is set.
 * Without a long enough secret nothing is authorized, so an unset or guessable value can never open the route.
 */
export function isCronAuthorized(header: string | null | undefined, secret: string | undefined): boolean {
  if (!secret || secret.length < 16 || !header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const given = Buffer.from(header);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
