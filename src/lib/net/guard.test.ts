import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { guard, isNetworkError } from "./guard";

describe("guard", () => {
  it("passes a normal result through", async () => {
    assert.deepEqual(await guard(async () => ({ ok: true as const })), { ok: true });
  });

  it("turns a network failure into the offline message", async () => {
    const res = await guard(async () => {
      throw new TypeError("Failed to fetch");
    });
    assert.deepEqual(res, { ok: false, error: "common:errors.offline" });
  });

  it("turns any other throw into the server message", async () => {
    const res = await guard(async () => {
      throw new Error("An error occurred in the Server Components render.");
    });
    assert.deepEqual(res, { ok: false, error: "common:errors.server" });
  });

  it("lets redirects and not-found through", async () => {
    await assert.rejects(guard(async () => { throw Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/login;307;" }); }));
    await assert.rejects(guard(async () => { throw Object.assign(new Error("x"), { digest: "NEXT_HTTP_ERROR_FALLBACK;404" }); }));
  });

  it("recognises browser fetch failures", () => {
    for (const m of ["Failed to fetch", "fetch failed", "Load failed", "NetworkError when attempting to fetch resource."]) assert.equal(isNetworkError(new TypeError(m)), true);
    assert.equal(isNetworkError(new Error("boom")), false);
  });
});
