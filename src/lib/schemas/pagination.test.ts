import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { z } from "zod";
import { clampPage, pageParams, pageRange } from "./pagination";

const schema = z.object(pageParams);

describe("pagination params", () => {
  it("parses good values and falls back on junk", () => {
    assert.deepEqual(schema.parse({ page: "3", size: "50" }), { page: 3, size: 50 });
    assert.deepEqual(schema.parse({ page: "-1", size: "33" }), { page: 1, size: 25 });
    assert.deepEqual(schema.parse({}), { page: 1, size: 25 });
    assert.deepEqual(schema.parse({ page: "abc", size: "1e9" }), { page: 1, size: 25 });
  });
  it("turns a page into a row range and clamps past the end", () => {
    assert.deepEqual(pageRange(1, 25), { from: 0, to: 24 });
    assert.deepEqual(pageRange(3, 10), { from: 20, to: 29 });
    assert.equal(clampPage(9, 25, 60), 3);
    assert.equal(clampPage(2, 25, 0), 1);
  });
});
