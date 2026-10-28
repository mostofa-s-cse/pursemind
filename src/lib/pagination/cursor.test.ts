import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decodeCursor, encodeCursor } from "./cursor";

const ID = "123e4567-e89b-42d3-a456-426614174000";
const row = { id: ID, created_at: "2026-10-28T06:50:59.067221+00:00", transaction_date: "2026-10-28", amount: "1500.50" };
const enc = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");

describe("cursor", () => {
  it("round-trips for date and amount sorts", () => {
    assert.deepEqual(decodeCursor("date", encodeCursor("date", row)), ["2026-10-28", row.created_at, ID]);
    assert.deepEqual(decodeCursor("amount", encodeCursor("amount", row)), ["1500.50", ID]);
  });
  it("a cursor for one sort is not valid for the other", () => {
    assert.equal(decodeCursor("amount", encodeCursor("date", row)), null);
    assert.equal(decodeCursor("date", encodeCursor("amount", row)), null);
  });
  it("rejects garbage and filter-injection attempts", () => {
    for (const bad of ["", "not-a-cursor", "%%%", enc("x"), enc([]), enc([1, 2, 3]), enc(["2026-01-01),or(id.neq.0", row.created_at, ID]), enc(["2026-10-28", "x),or(id.neq.0", ID]), enc(["2026-10-28", row.created_at, "1 or 1=1"])]) {
      assert.equal(decodeCursor("date", bad), null, bad);
    }
    assert.equal(decodeCursor("amount", enc(["1e9", ID])), null);
    assert.equal(decodeCursor("amount", enc(["10),or(x", ID])), null);
  });
});
