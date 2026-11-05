import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isFutureClaim, userFromClaims } from "./claims";

describe("userFromClaims", () => {
  it("builds the signed-in user from the verified token claims", () => {
    const u = userFromClaims({ sub: "u1", email: "a@b.co", app_metadata: { provider: "google" }, user_metadata: { full_name: "A" }, role: "authenticated" });
    assert.deepEqual(u, { id: "u1", email: "a@b.co", app_metadata: { provider: "google" }, user_metadata: { full_name: "A" } });
  });
  it("copes with a token without an email or metadata", () => {
    assert.deepEqual(userFromClaims({ sub: "u2" }), { id: "u2", email: undefined, app_metadata: {}, user_metadata: {} });
  });
  it("is null without a subject, so a malformed token is never a user", () => {
    assert.equal(userFromClaims({}), null);
    assert.equal(userFromClaims({ sub: "" }), null);
    assert.equal(userFromClaims({ sub: 5 }), null);
  });
});

describe("isFutureClaim", () => {
  it("flags a token issued more than the tolerance in the future (a clock stepped back)", () => {
    assert.equal(isFutureClaim({ iat: 1_000_100 }, 1_000_000), true);
    assert.equal(isFutureClaim({ iat: 1_000_020 }, 1_000_000), false);
    assert.equal(isFutureClaim({ iat: 999_000 }, 1_000_000), false);
    assert.equal(isFutureClaim({}, 1_000_000), false);
  });
});
