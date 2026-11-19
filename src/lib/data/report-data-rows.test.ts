import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { toExportRow } from "./report-data-rows";

const base = { transaction_date: "2026-11-19", type: "expense", is_outflow: true, amount: 500, description: "shopping", notes: null, account: { name: "Cash" } };

describe("toExportRow", () => {
  it("lists split lines in order in the category cell", () => {
    const row = toExportRow({ ...base, category: null, splits: [{ amount: 300, category: { name: "Food" } }, { amount: 200, category: { name: "Transport" } }] });
    assert.equal(row.category, "Food 300; Transport 200");
    assert.equal(row.amount, 500);
    assert.equal(row.signed, -500);
    assert.deepEqual(row.splits, [{ category: "Food", amount: 300 }, { category: "Transport", amount: 200 }]);
  });
  it("labels a split line whose category was deleted", () => {
    const row = toExportRow({ ...base, category: null, splits: [{ amount: 300, category: { name: "Food" } }, { amount: 200, category: null }] });
    assert.equal(row.category, "Food 300; Uncategorised 200");
  });
  it("leaves non-split rows unchanged", () => {
    const row = toExportRow({ ...base, category: { name: "Food" }, splits: [] });
    assert.equal(row.category, "Food");
    assert.equal("splits" in row, false);
    assert.equal(toExportRow({ ...base, category: null }).category, "");
  });
});
