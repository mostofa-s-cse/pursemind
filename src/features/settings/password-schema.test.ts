import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { passwordSchema } from "./password-schema";

describe("change password schema", () => {
  it("accepts a strong password typed twice", () => {
    assert.equal(passwordSchema.safeParse({ current: "Oldpass123", password: "Newpass123", confirm: "Newpass123" }).success, true);
  });
  it("refuses when the two passwords differ and says it is the confirm field", () => {
    const r = passwordSchema.safeParse({ current: "Oldpass123", password: "Newpass123", confirm: "Newpass124" });
    assert.equal(r.success, false);
    assert.deepEqual(r.error?.issues.map((i) => [i.path.join("."), i.message]), [["confirm", "validation.passwordMismatch"]]);
  });
  it("still enforces strength and a missing confirm", () => {
    assert.equal(passwordSchema.safeParse({ current: "x", password: "short1A", confirm: "short1A" }).success, false);
    assert.equal(passwordSchema.safeParse({ current: "x", password: "alllowercase1", confirm: "alllowercase1" }).success, false);
    assert.equal(passwordSchema.safeParse({ current: "Oldpass123", password: "Newpass123" }).success, false);
  });
  it("needs the current password and a new one that differs from it", () => {
    assert.equal(passwordSchema.safeParse({ current: "", password: "Newpass123", confirm: "Newpass123" }).success, false);
    assert.equal(passwordSchema.safeParse({ password: "Newpass123", confirm: "Newpass123" }).success, false);
    const same = passwordSchema.safeParse({ current: "Samepass123", password: "Samepass123", confirm: "Samepass123" });
    assert.equal(same.success, false);
    assert.deepEqual(same.error?.issues.map((i) => [i.path.join("."), i.message]), [["password", "validation.passwordSame"]]);
  });
});
