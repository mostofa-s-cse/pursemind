import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isFutureToken, jwtIssuedAt } from "./proxy";

const token = (payload: unknown) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

describe("session clock-skew guard", () => {
  it("reads iat and tolerates unreadable tokens", () => {
    assert.equal(jwtIssuedAt(token({ iat: 1000 })), 1000);
    for (const bad of [undefined, "", "abc", "a.b.c", token({}), token({ iat: "1000" }), token(null)]) assert.equal(jwtIssuedAt(bad as string | undefined), null);
  });
  it("flags only tokens issued meaningfully in the future", () => {
    const now = 1_000_000;
    assert.equal(isFutureToken(token({ iat: now - 3600 }), now), false);
    assert.equal(isFutureToken(token({ iat: now }), now), false);
    assert.equal(isFutureToken(token({ iat: now + 29 }), now), false); // normal small skew is fine
    assert.equal(isFutureToken(token({ iat: now + 31 }), now), true);
    assert.equal(isFutureToken(token({ iat: now + 3600 }), now), true);
  });
  it("never flags a token it cannot read (the auth server already vouched for the user)", () => {
    assert.equal(isFutureToken(undefined), false);
    assert.equal(isFutureToken("garbage"), false);
  });
});
