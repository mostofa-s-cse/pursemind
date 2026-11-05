import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { limitsByIp } from "./ip-limit";

describe("limitsByIp", () => {
  it("applies the per-IP limit to visitors who are not signed in", () => {
    assert.equal(limitsByIp({ signedIn: false }), true);
  });
  it("leaves signed-in users to their own per-user limits: many people share one IP (mobile networks, offices), and it would cost a Redis call per page view", () => {
    assert.equal(limitsByIp({ signedIn: true }), false);
  });
});
