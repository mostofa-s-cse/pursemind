import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { deleteAccountSchema } from "./schemas";

describe("delete account confirmation", () => {
  it("reports errors with namespace-qualified i18n keys so the shared field can translate them", () => {
    const r = deleteAccountSchema.safeParse({ password: "", confirm: "nope" });
    assert.equal(r.success, false);
    if (!r.success) assert.ok(r.error.issues.every((i) => i.message.startsWith("settings:danger.errors.")));
  });
  it("needs the password and the exact word DELETE", () => {
    assert.equal(deleteAccountSchema.safeParse({ password: "x", confirm: "DELETE" }).success, true);
    for (const confirm of ["delete", "Delete", "DELETE ", "", "yes"]) assert.equal(deleteAccountSchema.safeParse({ password: "x", confirm }).success, false, confirm);
    assert.equal(deleteAccountSchema.safeParse({ password: "", confirm: "DELETE" }).success, false);
    assert.equal(deleteAccountSchema.safeParse({ confirm: "DELETE" }).success, false);
  });
});
