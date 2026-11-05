import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { drainIfQueued } from "./drain-if-queued";

describe("drainIfQueued", () => {
  it("runs the queue once the job was really queued", async () => {
    let drained = 0;
    const ran = await drainIfQueued(Promise.resolve({ ok: true as const, jobId: "j1" }), async () => void drained++);
    assert.equal(ran, true);
    assert.equal(drained, 1);
  });
  it("does nothing when nothing was queued (too soon after the last one, overloaded, or the call failed)", async () => {
    let drained = 0;
    const drain = async () => void drained++;
    assert.equal(await drainIfQueued(Promise.resolve({ ok: false as const, reason: "busy" as const }), drain), false);
    assert.equal(await drainIfQueued(Promise.resolve(undefined), drain), false);
    assert.equal(drained, 0);
  });
  it("never throws: a failing drain is logged, not raised into the response", async () => {
    const errors: unknown[] = [];
    const ran = await drainIfQueued(Promise.resolve({ ok: true as const, jobId: "j1" }), async () => { throw new Error("boom"); }, (e) => errors.push(e));
    assert.equal(ran, true);
    assert.equal(errors.length, 1);
  });
});
