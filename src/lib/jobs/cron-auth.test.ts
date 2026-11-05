import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isCronAuthorized } from "./cron-auth";

describe("isCronAuthorized", () => {
  const secret = "a-long-random-secret-value";
  it("accepts exactly 'Bearer <secret>'", () => {
    assert.equal(isCronAuthorized(`Bearer ${secret}`, secret), true);
  });
  it("refuses a missing, wrong, differently-cased or malformed header", () => {
    for (const h of [null, undefined, "", secret, `bearer ${secret}`, `Bearer ${secret}x`, `Bearer ${secret.slice(1)}`, "Bearer ", `Basic ${secret}`]) {
      assert.equal(isCronAuthorized(h, secret), false, String(h));
    }
  });
  it("refuses everything when no secret is configured or it is too short", () => {
    assert.equal(isCronAuthorized("Bearer ", undefined), false);
    assert.equal(isCronAuthorized("Bearer undefined", undefined), false);
    assert.equal(isCronAuthorized("Bearer short", "short"), false);
    assert.equal(isCronAuthorized("Bearer ", ""), false);
  });
});
