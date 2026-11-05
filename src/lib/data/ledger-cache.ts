/**
 * A small in-memory cache of decrypted ledgers, one per user, valid while the user's `ledger_version` is unchanged
 * (the database bumps it whenever a transaction or account of theirs changes). It lives in the server process and
 * is bounded: by the total number of transaction rows held, and by age. Least recently used users are dropped first.
 * Nothing here is shared between users: the key is the user id.
 */
type Entry<T> = { version: number | string; value: T; rows: number; at: number };

export class LedgerCache<T> {
  private entries = new Map<string, Entry<T>>();
  private total = 0;
  private maxRows: number;
  private ttlMs: number;
  private now: () => number;

  constructor(opts: { maxRows: number; ttlMs: number; now?: () => number }) {
    this.maxRows = opts.maxRows;
    this.ttlMs = opts.ttlMs;
    this.now = opts.now ?? Date.now;
  }

  get rows() {
    return this.total;
  }

  get(userId: string, version: number | string): T | undefined {
    const e = this.entries.get(userId);
    if (!e) return undefined;
    if (this.now() - e.at > this.ttlMs) {
      this.drop(userId);
      return undefined;
    }
    if (e.version !== version) return undefined; // the caller will set the fresh one, which replaces this
    this.entries.delete(userId); // re-insert: now the most recently used
    this.entries.set(userId, e);
    return e.value;
  }

  set(userId: string, version: number | string, value: T, rows: number): void {
    this.drop(userId);
    if (rows > this.maxRows) return;
    this.entries.set(userId, { version, value, rows, at: this.now() });
    this.total += rows;
    for (const [id] of this.entries) {
      if (this.total <= this.maxRows) break;
      this.drop(id); // the oldest key comes first
    }
  }

  private drop(userId: string) {
    const e = this.entries.get(userId);
    if (!e) return;
    this.total -= e.rows;
    this.entries.delete(userId);
  }
}
