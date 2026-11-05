import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { LedgerCache } from "./ledger-cache";

describe("LedgerCache", () => {
  const make = (maxRows = 100, ttlMs = 1000, t = { now: 0 }) => ({ cache: new LedgerCache<string>({ maxRows, ttlMs, now: () => t.now }), t });

  it("returns what was stored for the same user and version", () => {
    const { cache } = make();
    cache.set("u1", 5, "ledger-a", 10);
    assert.equal(cache.get("u1", 5), "ledger-a");
  });
  it("misses when the data changed (another version) or for another user", () => {
    const { cache } = make();
    cache.set("u1", 5, "ledger-a", 10);
    assert.equal(cache.get("u1", 6), undefined);
    assert.equal(cache.get("u2", 5), undefined);
  });
  it("forgets an entry after the time limit", () => {
    const { cache, t } = make(100, 1000);
    cache.set("u1", 1, "a", 10);
    t.now = 999;
    assert.equal(cache.get("u1", 1), "a");
    t.now = 2000;
    assert.equal(cache.get("u1", 1), undefined);
  });
  it("drops the least recently used user first when it holds too many rows", () => {
    const { cache } = make(100);
    cache.set("a", 1, "A", 40);
    cache.set("b", 1, "B", 40);
    cache.get("a", 1); // a is now the most recently used
    cache.set("c", 1, "C", 40); // 120 rows: b goes
    assert.equal(cache.get("b", 1), undefined);
    assert.equal(cache.get("a", 1), "A");
    assert.equal(cache.get("c", 1), "C");
  });
  it("does not keep one ledger that is bigger than the whole budget, and replaces an older version of the same user", () => {
    const { cache } = make(100);
    cache.set("big", 1, "X", 500);
    assert.equal(cache.get("big", 1), undefined);
    cache.set("u", 1, "old", 30);
    cache.set("u", 2, "new", 30);
    assert.equal(cache.get("u", 1), undefined);
    assert.equal(cache.get("u", 2), "new");
    assert.equal(cache.rows, 30);
  });
});
