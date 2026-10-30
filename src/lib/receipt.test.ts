import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { RECEIPT_MAX_BYTES, receiptProblem } from "./receipt";

describe("receiptProblem", () => {
  it("accepts images and PDFs up to 2 MB", () => {
    assert.equal(receiptProblem({ size: 1000, type: "image/png" }), null);
    assert.equal(receiptProblem({ size: RECEIPT_MAX_BYTES, type: "application/pdf" }), null);
  });
  it("names the size when a file is over 2 MB", () => {
    assert.deepEqual(receiptProblem({ size: RECEIPT_MAX_BYTES + 1, type: "image/jpeg" }), { code: "size", mb: "2.00" });
    assert.deepEqual(receiptProblem({ size: 7.25 * 1024 * 1024, type: "image/webp" }), { code: "size", mb: "7.25" });
  });
  it("refuses other file types before checking size", () => {
    assert.deepEqual(receiptProblem({ size: 10, type: "image/gif" }), { code: "type" });
    assert.deepEqual(receiptProblem({ size: 10, type: "" }), { code: "type" });
  });
});
