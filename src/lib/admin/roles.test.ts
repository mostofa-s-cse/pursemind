import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAdmin, isSupport, roleSchema } from "./roles";

describe("admin roles", () => {
  it("only admins are admins; support and admins are support", () => {
    assert.equal(isAdmin({ role: "admin" }), true);
    assert.equal(isAdmin({ role: "support" }), false);
    assert.equal(isAdmin({ role: "user" }), false);
    assert.equal(isSupport({ role: "support" }), true);
    assert.equal(isSupport({ role: "admin" }), true);
    assert.equal(isSupport({ role: "user" }), false);
  });
  it("suspended accounts lose every privilege", () => {
    assert.equal(isAdmin({ role: "admin", suspended_at: "2026-10-28T00:00:00Z" }), false);
    assert.equal(isSupport({ role: "support", suspended_at: "2026-10-28T00:00:00Z" }), false);
  });
  it("missing or unknown profiles are never privileged", () => {
    for (const p of [null, undefined, {}, { role: null }, { role: "root" }, { role: "ADMIN" }]) {
      assert.equal(isAdmin(p), false);
      assert.equal(isSupport(p), false);
    }
  });
  it("role input is validated", () => {
    assert.equal(roleSchema.safeParse("admin").success, true);
    assert.equal(roleSchema.safeParse("root").success, false);
    assert.equal(roleSchema.safeParse(undefined).success, false);
  });
});
