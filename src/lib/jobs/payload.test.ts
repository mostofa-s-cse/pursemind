import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { samePayload } from "./payload";

describe("samePayload", () => {
  it("ignores key order and compares nested values", () => {
    assert.equal(samePayload({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 }), true);
    assert.equal(samePayload({ from: "2026-01-01", to: "2026-12-31" }, { from: "2026-01-01", to: "2026-06-30" }), false);
    assert.equal(samePayload({ path: "a" }, { path: "b" }), false);
    assert.equal(samePayload({}, {}), true);
    assert.equal(samePayload([1, 2], [2, 1]), false, "arrays are ordered");
  });
});
