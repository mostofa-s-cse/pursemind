/** Allows one call per `gapMs`: returns true when the caller may go ahead, false while the gap has not passed. */
export function createThrottle(gapMs: number, now: () => number = Date.now): () => boolean {
  let last = Number.NEGATIVE_INFINITY;
  return () => {
    const t = now();
    if (t - last < gapMs) return false;
    last = t;
    return true;
  };
}
