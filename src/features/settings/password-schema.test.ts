import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { passwordSchema } from "./password-schema";

describe("change password schema", () => {
  it("accepts a strong password typed twice", () => {
    assert.equal(passwordSchema.safeParse({ password: "Newpass123", confirm: "Newpass123" }).success, true);
  });
  it("refuses when the two passwords differ and says it is the confirm field", () => {
    const r = passwordSchema.safeParse({ password: "Newpass123", confirm: "Newpass124" });
    assert.equal(r.success, false);
    assert.deepEqual(r.error?.issues.map((i) => [i.path.join("."), i.message]), [["confirm", "validation.passwordMismatch"]]);
  });
  it("still enforces strength and a missing confirm", () => {
    assert.equal(passwordSchema.safeParse({ password: "short1A", confirm: "short1A" }).success, false);
    assert.equal(passwordSchema.safeParse({ password: "alllowercase1", confirm: "alllowercase1" }).success, false);
    assert.equal(passwordSchema.safeParse({ password: "Newpass123" }).success, false);
  });
});
