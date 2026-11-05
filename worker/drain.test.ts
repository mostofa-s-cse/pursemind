import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { drainJobs } from "./drain";
import type { JobRow } from "./queue";

const job = (id: string) => ({ id, user_id: "u", type: "export.report", payload: {}, attempts: 1, max_attempts: 3 }) as JobRow;
const queueOf = (batches: JobRow[][], log: string[] = []) => ({
  reap: async () => (log.push("reap"), 2),
  claim: async (n: number) => (log.push(`claim:${n}`), batches.shift() ?? []),
});

describe("drainJobs", () => {
  it("reaps expired leases once, then runs batches until the queue is empty", async () => {
    const log: string[] = [];
    const ran: string[] = [];
    const r = await drainJobs(queueOf([[job("a"), job("b")], [job("c")]], log), async (j) => void ran.push(j.id), { budgetMs: 10_000, concurrency: 4 });
    assert.deepEqual(r, { ran: 3, reaped: 2 });
    assert.deepEqual(ran.sort(), ["a", "b", "c"]);
    assert.deepEqual(log, ["reap", "claim:4", "claim:4", "claim:4"]);
  });
  it("stops claiming once the time budget is used, leaving the rest queued", async () => {
    let t = 0;
    const log: string[] = [];
    const r = await drainJobs(queueOf([[job("a")], [job("b")], [job("c")]], log), async () => void (t += 6_000), { budgetMs: 10_000, concurrency: 1, now: () => t });
    assert.equal(r.ran, 2);
    assert.equal(log.filter((l) => l.startsWith("claim")).length, 2);
  });
  it("keeps going when one job throws", async () => {
    const ran: string[] = [];
    const r = await drainJobs(queueOf([[job("a"), job("b")], [job("c")]]), async (j) => {
      ran.push(j.id);
      if (j.id === "a") throw new Error("boom");
    }, { budgetMs: 10_000, concurrency: 2 });
    assert.equal(r.ran, 3);
    assert.deepEqual(ran.sort(), ["a", "b", "c"]);
  });
  it("does nothing when the queue is empty", async () => {
    const r = await drainJobs(queueOf([]), async () => assert.fail("no job expected"), { budgetMs: 1_000, concurrency: 4 });
    assert.equal(r.ran, 0);
  });
});
