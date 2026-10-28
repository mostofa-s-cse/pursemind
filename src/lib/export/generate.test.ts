import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateExport, toCsv } from "./generate";

const row = (over: Partial<Parameters<typeof toCsv>[0][number]> = {}) => ({
  date: "2026-10-28", type: "expense", account: "DBBL", category: "Bazar", description: "bazar", amount: 1500.5, signed: -1500.5, notes: "", ...over,
});

describe("export generation", () => {
  it("csv starts with a BOM, quotes commas/quotes/newlines", () => {
    const csv = toCsv([row({ description: 'say "hi", ok\nnext' })]);
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.match(csv, /"say ""hi"", ok\nnext"/);
  });
  it("csv neutralises spreadsheet formulas in user text", () => {
    for (const evil of ["=HYPERLINK(\"http://x\")", "+1+1", "-2+3", "@SUM(A1)"]) {
      assert.match(toCsv([row({ description: evil })]), /'[=+\-@]/);
    }
    assert.doesNotMatch(toCsv([row({ amount: -5 })]), /'-5/, "numbers are not text");
  });
  it("csv keeps Bangla text", () => assert.match(toCsv([row({ category: "বাজার" })]), /বাজার/));
  it("xlsx and pdf have the right magic bytes", async () => {
    const x = await generateExport("xlsx", [row()], { from: "2026-01-01", to: "2026-12-31" });
    const p = await generateExport("pdf", [row()], { from: "2026-01-01", to: "2026-12-31" });
    assert.equal(x.buffer.subarray(0, 2).toString(), "PK");
    assert.equal(p.buffer.subarray(0, 4).toString(), "%PDF");
    assert.equal(x.ext, "xlsx");
    assert.equal(p.contentType, "application/pdf");
  });
  it("handles zero rows", async () => {
    for (const f of ["csv", "xlsx", "pdf"] as const) assert.ok((await generateExport(f, [], { from: "2026-01-01", to: "2026-01-02" })).buffer.length > 0, f);
  });
});
