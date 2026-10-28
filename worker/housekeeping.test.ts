import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isExpired } from "./housekeeping";

describe("housekeeping", () => {
  const now = Date.parse("2026-10-28T12:00:00Z");
  const day = 24 * 3600 * 1000;
  it("expires only files older than the max age", () => {
    assert.equal(isExpired("2026-10-27T11:59:00Z", now, day), true);
    assert.equal(isExpired("2026-10-27T12:01:00Z", now, day), false);
    assert.equal(isExpired("2026-10-28T11:00:00Z", now, day), false);
  });
  it("never deletes when the timestamp is missing or unreadable", () => {
    for (const bad of [null, undefined, "", "yesterday"]) assert.equal(isExpired(bad, now, day), false);
  });
});
