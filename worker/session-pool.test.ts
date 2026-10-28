import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SessionPool } from "./session-pool";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function fakeFactory(delayMs = 5, failFor: string[] = []) {
  const log = { created: [] as string[], revoked: [] as string[], inFlight: new Map<string, number>(), maxParallelPerUser: 0 };
  const create = async (userId: string) => {
    const n = (log.inFlight.get(userId) ?? 0) + 1;
    log.inFlight.set(userId, n);
    log.maxParallelPerUser = Math.max(log.maxParallelPerUser, n);
    await sleep(delayMs);
    log.inFlight.set(userId, n - 1);
    if (failFor.includes(userId)) throw new Error("boom");
    log.created.push(userId);
    return { userId, revoke: async () => void log.revoked.push(userId) };
  };
  return { create, log };
}

describe("SessionPool", () => {
  it("creates exactly one session for many concurrent jobs of the same user", async () => {
    const { create, log } = fakeFactory(20);
    const pool = new SessionPool(create, { idleMs: 1000, maxAgeMs: 60_000 });
    const got = await Promise.all(Array.from({ length: 25 }, () => pool.acquire("u1")));
    assert.equal(log.created.length, 1);
    assert.equal(log.maxParallelPerUser, 1);
    assert.equal(new Set(got.map((g) => g.session)).size, 1);
    got.forEach((g) => g.release());
    await pool.closeAll();
  });

  it("different users are created in parallel and independently", async () => {
    const { create, log } = fakeFactory(10);
    const pool = new SessionPool(create, { idleMs: 1000, maxAgeMs: 60_000 });
    const [a, b] = await Promise.all([pool.acquire("a"), pool.acquire("b")]);
    assert.deepEqual(log.created.sort(), ["a", "b"]);
    a.release(); b.release();
    await pool.closeAll();
    assert.deepEqual(log.revoked.sort(), ["a", "b"]);
  });

  it("keeps the session while in use, revokes only after it has been idle", async () => {
    const { create, log } = fakeFactory(1);
    const pool = new SessionPool(create, { idleMs: 30, maxAgeMs: 60_000 });
    const first = await pool.acquire("u");
    const second = await pool.acquire("u");
    first.release();
    await sleep(60);
    assert.equal(log.revoked.length, 0, "still referenced by the second job");
    second.release();
    await sleep(15);
    assert.equal(log.revoked.length, 0, "idle grace period not over yet");
    await sleep(40);
    assert.deepEqual(log.revoked, ["u"]);
    assert.equal(pool.size, 0);
  });

  it("a burst within the idle window reuses the same session", async () => {
    const { create, log } = fakeFactory(1);
    const pool = new SessionPool(create, { idleMs: 100, maxAgeMs: 60_000 });
    for (let i = 0; i < 5; i++) { (await pool.acquire("u")).release(); await sleep(5); }
    assert.equal(log.created.length, 1);
    await pool.closeAll();
  });

  it("replaces an expired idle session and never caches a failure", async () => {
    let t = 0;
    const { create, log } = fakeFactory(1, ["bad"]);
    const pool = new SessionPool(create, { idleMs: 10_000, maxAgeMs: 1000, now: () => t });
    (await pool.acquire("u")).release();
    t = 5000;
    (await pool.acquire("u")).release();
    assert.equal(log.created.length, 2);
    await assert.rejects(pool.acquire("bad"), /boom/);
    await assert.rejects(pool.acquire("bad"), /boom/);
    assert.equal(pool.size, 1, "failed entries are removed");
    await pool.closeAll();
  });

  it("release is idempotent", async () => {
    const { create } = fakeFactory(1);
    const pool = new SessionPool(create, { idleMs: 10, maxAgeMs: 60_000 });
    const h = await pool.acquire("u");
    const h2 = await pool.acquire("u");
    h.release(); h.release(); h.release();
    await sleep(30);
    assert.equal(pool.size, 1, "second holder still owns it");
    h2.release();
    await pool.closeAll();
  });
});
