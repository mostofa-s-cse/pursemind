/**
 * Whether a request is counted against the per-IP limit. Visitors who are not signed in are (login, sign-up, public
 * pages). Signed-in users are not: they have per-user limits for writes and every costly action, many people share one
 * IP address (mobile carriers and offices put thousands behind one), and a counter per page view would be a Redis call
 * on every click for every user.
 */
export const limitsByIp = ({ signedIn }: { signedIn: boolean }): boolean => !signedIn;
