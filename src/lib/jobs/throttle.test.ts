import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createThrottle } from "./throttle";

describe("createThrottle", () => {
  it("lets one call through, blocks the ones within the gap, and lets the next one through after it", () => {
    let t = 0;
    const allow = createThrottle(30_000, () => t);
    assert.equal(allow(), true);
    t = 10_000;
    assert.equal(allow(), false);
    t = 29_999;
    assert.equal(allow(), false);
    t = 30_000;
    assert.equal(allow(), true);
    t = 31_000;
    assert.equal(allow(), false);
  });
});
