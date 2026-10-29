import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { auditSearchSchema, changeRoleSchema, decodeCursor, deleteUserSchema, encodeCursor, suspendUserSchema, userListSearchSchema } from "./schemas";

const id = "11111111-1111-4111-8111-111111111111";

describe("admin schemas", () => {
  it("suspend needs a real reason", () => {
    assert.equal(suspendUserSchema.safeParse({ userId: id, reason: "  x " }).success, false);
    assert.equal(suspendUserSchema.safeParse({ userId: id, reason: "x".repeat(301) }).success, false);
    assert.equal(suspendUserSchema.safeParse({ userId: id, reason: "  chargeback abuse " }).data?.reason, "chargeback abuse");
    assert.equal(suspendUserSchema.safeParse({ userId: "nope", reason: "because" }).success, false);
  });
  it("role change accepts only known roles and needs the password", () => {
    assert.equal(changeRoleSchema.safeParse({ userId: id, role: "admin", password: "p" }).success, true);
    assert.equal(changeRoleSchema.safeParse({ userId: id, role: "root", password: "p" }).success, false);
    assert.equal(changeRoleSchema.safeParse({ userId: id, role: "user", password: "" }).success, false);
  });
  it("delete needs the typed email and the password", () => {
    assert.equal(deleteUserSchema.safeParse({ userId: id, confirmEmail: "a@b.co", password: "p" }).success, true);
    assert.equal(deleteUserSchema.safeParse({ userId: id, confirmEmail: " ", password: "p" }).success, false);
    assert.equal(deleteUserSchema.safeParse({ userId: id, confirmEmail: "a@b.co", password: "" }).success, false);
  });
  it("cursor round-trips and rejects anything else", () => {
    const at = "2026-10-28T10:15:30.123456+00:00";
    assert.deepEqual(decodeCursor(encodeCursor(at, id)), { createdAt: at, id });
    for (const bad of [undefined, "", "!!!", Buffer.from("x|y").toString("base64url"), Buffer.from(`2026-10-28T10:15:30Z|nope`).toString("base64url"), "a".repeat(300)]) {
      assert.equal(decodeCursor(bad), null);
    }
  });
  it("list search params fall back instead of throwing", () => {
    assert.deepEqual(userListSearchSchema.parse({ q: "  bob ", after: "abc" }), { q: "bob", after: "abc" });
    assert.equal(userListSearchSchema.parse({ q: "x".repeat(200) }).q, undefined);
    assert.equal(userListSearchSchema.parse({}).q, undefined);
  });
  it("audit filters fall back instead of throwing and never pass junk on", () => {
    assert.deepEqual(auditSearchSchema.parse({ action: "user_suspended", user: id, after: "42", page: "2", size: "50" }), { action: "user_suspended", user: id, after: 42, page: 2, size: 50 });
    assert.deepEqual(auditSearchSchema.parse({ action: "drop table", user: "x,or.1", after: "-5", page: "0", size: "7" }), { action: undefined, user: undefined, after: undefined, page: 1, size: 25 });
    assert.equal(auditSearchSchema.parse({ after: "abc" }).after, undefined);
    assert.equal(auditSearchSchema.parse({ after: "1.5" }).after, undefined);
  });
});
