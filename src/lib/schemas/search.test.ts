import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { budgetsSearchSchema, calendarSearchSchema, loginSearchSchema, parseSearch, periodSearchSchema, reportsSearchSchema, transactionsSearchSchema } from "./search";

const UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("search param schemas", () => {
  it("defaults when nothing is supplied", () => {
    const p = parseSearch(periodSearchSchema, {});
    assert.equal(p.period, "month");
    assert.equal(p.from, undefined);
    assert.equal(p.to, undefined);
    assert.equal(parseSearch(reportsSearchSchema, {}).view, "monthly");
    assert.equal(parseSearch(transactionsSearchSchema, {}).sort, "date");
    assert.equal(parseSearch(transactionsSearchSchema, {}).dir, "desc");
  });

  it("one bad value is dropped without discarding the rest", () => {
    const r = parseSearch(transactionsSearchSchema, { account: "not-a-uuid", category: UUID, type: "hacker", from: "2026-02-31", to: "2026-03-01", sort: "price" });
    assert.equal(r.account, undefined);
    assert.equal(r.category, UUID);
    assert.equal(r.type, undefined);
    assert.equal(r.from, undefined);
    assert.equal(r.to, "2026-03-01");
    assert.equal(r.sort, "date");
  });

  it("repeated params use the first value", () => {
    assert.equal(parseSearch(budgetsSearchSchema, { month: ["2026-10", "2020-01"] }).month, "2026-10");
  });

  it("search text is trimmed, bounded, and empty becomes undefined", () => {
    assert.equal(parseSearch(transactionsSearchSchema, { q: "  bazar  " }).q, "bazar");
    assert.equal(parseSearch(transactionsSearchSchema, { q: "   " }).q, undefined);
    assert.equal(parseSearch(transactionsSearchSchema, { q: "x".repeat(101) }).q, undefined);
  });

  it("calendar, reports and login params", () => {
    assert.deepEqual(parseSearch(calendarSearchSchema, { month: "2026-10", day: "2026-10-28" }), { month: "2026-10", day: "2026-10-28" });
    assert.equal(parseSearch(calendarSearchSchema, { day: "2026-10-99" }).day, undefined);
    assert.equal(parseSearch(reportsSearchSchema, { view: "drop table" }).view, "monthly");
    assert.equal(parseSearch(reportsSearchSchema, { view: "networth", period: "year" }).period, "year");
    assert.equal(parseSearch(loginSearchSchema, { next: "//evil.com" }).next, undefined);
    assert.equal(parseSearch(loginSearchSchema, { next: "/budgets" }).next, "/budgets");
  });
});
