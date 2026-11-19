import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { exportFilename, generateExport, prettyDate, summarize, toCsv } from "./generate";

const row = (over: Partial<Parameters<typeof toCsv>[0][number]> = {}) => ({
  date: "2026-10-28", type: "expense", account: "DBBL", category: "Bazar", description: "bazar", amount: 1500.5, signed: -1500.5, notes: "", ...over,
});
const range = { from: "2026-01-01", to: "2026-12-31" };

describe("export generation", () => {
  it("summary spreads a split expense over its lines", () => {
    const split = row({ amount: 500, category: "Food 300; Transport 200", splits: [{ category: "Food", amount: 300 }, { category: "Transport", amount: 200 }] });
    const s = summarize([split]);
    assert.deepEqual(s.categories.map((c) => [c.name, c.amount]), [["Food", 300], ["Transport", 200]]);
    assert.equal(s.expense, 500);
  });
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
    const x = await generateExport("xlsx", [row()], range);
    const p = await generateExport("pdf", [row()], range);
    assert.equal(x.buffer.subarray(0, 2).toString(), "PK");
    assert.equal(p.buffer.subarray(0, 4).toString(), "%PDF");
    assert.equal(x.ext, "xlsx");
    assert.equal(p.contentType, "application/pdf");
  });
  it("handles zero rows", async () => {
    for (const f of ["csv", "xlsx", "pdf"] as const) assert.ok((await generateExport(f, [], { from: "2026-01-01", to: "2026-01-02" })).buffer.length > 0, f);
  });
  it("handles many rows, Bangla text and long descriptions in the pdf", async () => {
    const rows = Array.from({ length: 400 }, (_, i) => row({ description: i % 3 ? "বাজার ".repeat(30) : "x".repeat(200), category: i % 2 ? "বাজার" : "Food", amount: i + 0.5 }));
    const p = await generateExport("pdf", rows, range, { owner: "মোস্তফা" });
    assert.equal(p.buffer.subarray(0, 4).toString(), "%PDF");
  });
});

describe("export file name and summary", () => {
  it("names the file after the product, the report and the period", () => {
    assert.equal(exportFilename("pdf", { from: "2025-11-01", to: "2026-10-30" }), "PurseMind-Transactions-Report_2025-11-01_to_2026-10-30.pdf");
    assert.equal(exportFilename("xlsx", range), "PurseMind-Transactions-Report_2026-01-01_to_2026-12-31.xlsx");
  });
  it("formats dates the same everywhere", () => assert.equal(prettyDate("2026-10-05"), "5 Oct 2026"));
  it("totals income and expense in paisa-safe steps and ranks categories", () => {
    const s = summarize([
      row({ type: "income", amount: 0.1, category: "Salary" }),
      row({ type: "income", amount: 0.2, category: "Salary" }),
      row({ type: "expense", amount: 30, category: "Food" }),
      row({ type: "expense", amount: 70, category: "Bills" }),
      row({ type: "transfer", amount: 999, category: "" }),
    ]);
    assert.equal(s.income, 0.3);
    assert.equal(s.expense, 100);
    assert.equal(s.net, -99.7);
    assert.equal(s.count, 5);
    assert.deepEqual(s.categories.map((c) => [c.name, c.share]), [["Bills", 0.7], ["Food", 0.3]]);
  });
  it("folds small categories into Other", () => {
    const rows = Array.from({ length: 12 }, (_, i) => row({ category: `C${i}`, amount: 100 - i }));
    const s = summarize(rows, 8);
    assert.equal(s.categories.length, 9);
    assert.equal(s.categories.at(-1)?.name, "Other");
  });
  it("the xlsx has a summary sheet and a transactions sheet with real dates and totals", async () => {
    const ExcelJS = (await import("exceljs")).default;
    const f = await generateExport("xlsx", [row({ type: "income", amount: 10, signed: 10 }), row()], range, { owner: "Other" });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(f.buffer as unknown as ArrayBuffer);
    assert.deepEqual(wb.worksheets.map((w) => w.name), ["Summary", "Transactions"]);
    const tx = wb.getWorksheet("Transactions")!;
    assert.ok(tx.getCell("A2").value instanceof Date);
    assert.equal(tx.getCell("B2").value, "Income");
    assert.equal(tx.rowCount, 4, "header + 2 rows + totals");
    assert.equal(wb.getWorksheet("Summary")!.getCell("B3").value, `1 Jan 2026 to 31 Dec 2026`);
  });
});
