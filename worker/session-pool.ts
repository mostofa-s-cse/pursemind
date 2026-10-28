/**
 * Shares one authenticated session per user across concurrent jobs.
 *
 * Why: the auth server keeps a single pending sign-in token per user, so minting sessions for the same user in
 * parallel makes them overwrite each other (observed as random "could not start a session" failures). Creation is
 * therefore serialized per user, and the session is reused by every job for that user until it has been idle for
 * `idleMs` (bursts reuse it; quiet users don't keep a live token around) or reached `maxAgeMs` (tokens expire).
 */
export type Revocable = { revoke: () => Promise<void> };

type Entry<S extends Revocable> = { session: Promise<S>; refs: number; createdAt: number; idleTimer?: ReturnType<typeof setTimeout> };

export class SessionPool<S extends Revocable> {
  private entries = new Map<string, Entry<S>>();

  constructor(
    private create: (userId: string) => Promise<S>,
    private opts: { idleMs: number; maxAgeMs: number; now?: () => number } = { idleMs: 60_000, maxAgeMs: 30 * 60_000 },
  ) {}

  private now = () => (this.opts.now ?? Date.now)();

  async acquire(userId: string): Promise<{ session: S; release: () => void }> {
    let entry = this.entries.get(userId);
    // A session that is too old and not in use is replaced; one that is in use is kept until its jobs finish.
    if (entry && entry.refs === 0 && this.now() - entry.createdAt > this.opts.maxAgeMs) {
      this.drop(userId, entry);
      entry = undefined;
    }
    if (!entry) {
      entry = { session: this.create(userId), refs: 0, createdAt: this.now() };
      this.entries.set(userId, entry);
    }
    clearTimeout(entry.idleTimer);
    entry.refs++;

    let session: S;
    try {
      session = await entry.session;
    } catch (e) {
      // Don't cache failures: the next job gets a fresh attempt.
      entry.refs--;
      if (this.entries.get(userId) === entry) this.entries.delete(userId);
      throw e;
    }

    const e = entry;
    let released = false;
    return {
      session,
      release: () => {
        if (released) return;
        released = true;
        e.refs--;
        if (e.refs === 0) e.idleTimer = setTimeout(() => this.drop(userId, e), this.opts.idleMs);
      },
    };
  }

  private drop(userId: string, entry: Entry<S>) {
    clearTimeout(entry.idleTimer);
    if (this.entries.get(userId) === entry) this.entries.delete(userId);
    void entry.session.then((s) => s.revoke()).catch(() => undefined);
  }

  /** Revoke everything now (shutdown). */
  async closeAll() {
    const all = [...this.entries.entries()];
    this.entries.clear();
    await Promise.allSettled(
      all.map(async ([, e]) => {
        clearTimeout(e.idleTimer);
        await e.session.then((s) => s.revoke());
      }),
    );
  }

  get size() {
    return this.entries.size;
  }
}
