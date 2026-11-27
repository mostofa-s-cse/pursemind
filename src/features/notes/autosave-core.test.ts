import assert from "node:assert/strict";
import { afterEach, describe, it, mock } from "node:test";
import { createAutosaver, type SaveState } from "./autosave-core";

afterEach(() => mock.timers.reset());

const setup = (results: ({ ok: boolean; stop?: boolean } | "throw")[]) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const states: SaveState[] = [];
  let calls = 0;
  let abandoned = 0;
  const a = createAutosaver({
    delayMs: 800,
    retryMs: 5000,
    save: async () => {
      const r = results[Math.min(calls++, results.length - 1)];
      if (r === "throw") throw new Error("boom");
      return r;
    },
    onState: (s) => states.push(s),
    onAbandoned: () => abandoned++,
  });
  return { a, states, calls: () => calls, abandoned: () => abandoned };
};

describe("createAutosaver", () => {
  it("saves once after the debounce, however many edits came before it", async () => {
    const s = setup([{ ok: true }]);
    s.a.schedule();
    s.a.schedule();
    mock.timers.tick(799);
    assert.equal(s.calls(), 0);
    mock.timers.tick(1);
    await s.a.flush();
    assert.equal(s.calls(), 1);
    assert.equal(s.states.at(-1), "saved");
  });
  it("retries a failed save after retryMs and keeps the note dirty", async () => {
    const s = setup([{ ok: false }, { ok: true }]);
    s.a.schedule();
    await s.a.flush();
    assert.equal(s.states.at(-1), "error");
    mock.timers.tick(5000);
    await new Promise((r) => setImmediate(r));
    assert.equal(s.calls(), 2);
    assert.equal(s.states.at(-1), "saved");
  });
  it("stops for good when the save says stop (a conflict, or a note that is gone): no retry, no more saves", async () => {
    const s = setup([{ ok: false, stop: true }, { ok: true }]);
    s.a.schedule();
    await s.a.flush();
    mock.timers.tick(60_000);
    s.a.schedule();
    mock.timers.tick(60_000);
    await new Promise((r) => setImmediate(r));
    assert.equal(s.calls(), 1);
    assert.equal(s.states.at(-1), "error");
  });
  it("dispose saves what is pending", async () => {
    const s = setup([{ ok: true }]);
    s.a.schedule();
    await s.a.dispose();
    assert.equal(s.calls(), 1);
    assert.equal(s.abandoned(), 0);
  });
  it("dispose with a failing save reports the lost edit and never sets a retry timer", async () => {
    const s = setup([{ ok: false }, { ok: true }]);
    s.a.schedule();
    await s.a.dispose();
    assert.equal(s.abandoned(), 1);
    mock.timers.tick(60_000);
    await new Promise((r) => setImmediate(r));
    assert.equal(s.calls(), 1);
  });
  it("dispose with a save that throws also reports the lost edit", async () => {
    const s = setup(["throw"]);
    s.a.schedule();
    await s.a.dispose();
    assert.equal(s.abandoned(), 1);
  });
  it("dispose after a clean save does not report anything and does not save again", async () => {
    const s = setup([{ ok: true }]);
    s.a.schedule();
    await s.a.flush();
    await s.a.dispose();
    assert.equal(s.calls(), 1);
    assert.equal(s.abandoned(), 0);
  });
});
