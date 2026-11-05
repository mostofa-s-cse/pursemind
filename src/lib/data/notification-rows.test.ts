import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { billDueRow } from "./notification-rows";

describe("billDueRow", () => {
  it("never stores the amount: notifications are plaintext in the database", () => {
    const row = billDueRow("u1", { id: "r1", description: "House rent", next_run_date: "2026-11-15", amount: 18000 } as never);
    assert.equal(row.type, "bill_due");
    assert.deepEqual(JSON.parse(row.body), { name: "House rent", date: "2026-11-15" });
    assert.equal(row.body.includes("18000"), false);
    assert.equal(row.dedupe_key, "bill:r1:2026-11-15");
  });
});
