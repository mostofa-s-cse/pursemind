import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { summarize, type CatTotal, type SummaryInput } from "./compute";
import { lastCompletedPeriod } from "./period";

const cat = (id: string, total: number): CatTotal => ({ id, name: id, nameBn: null, total });
const base = (over: Partial<SummaryInput> = {}): SummaryInput => ({ kind: "month", income: 50000, expense: 30000, prevIncome: 50000, prevExpense: 28000, categories: [], prevCategories: [], goals: [], ...over });

describe("lastCompletedPeriod", () => {
  it("is last Saturday-to-Friday week, whatever day of the week it is today", () => {
    // 2026-12-05 is a Saturday: the week that just ended is Sat 28 Nov to Fri 4 Dec.
    for (const today of ["2026-12-05", "2026-12-06", "2026-12-09", "2026-12-11"]) {
      const p = lastCompletedPeriod("week", today);
      assert.equal(p.from, "2026-11-28");
      assert.equal(p.to, "2026-12-04");
      assert.equal(p.prevFrom, "2026-11-21");
      assert.equal(p.prevTo, "2026-11-27");
    }
    assert.equal(lastCompletedPeriod("week", "2026-12-12").from, "2026-12-05");
  });
  it("is the previous calendar month, across a year end", () => {
    const p = lastCompletedPeriod("month", "2027-01-03");
    assert.deepEqual([p.from, p.to, p.prevFrom, p.prevTo], ["2026-12-01", "2026-12-31", "2026-11-01", "2026-11-30"]);
    assert.equal(lastCompletedPeriod("month", "2026-03-31").to, "2026-02-28");
  });
});

describe("summarize", () => {
  it("works out net, savings rate and the change against the period before", () => {
    const s = summarize(base());
    assert.equal(s.net, 20000);
    assert.equal(s.savingsRate, 40);
    assert.ok(Math.abs((s.expenseChangePct ?? 0) - 7.142857) < 1e-4);
    assert.equal(s.hasData, true);
  });
  it("has no rate or change when there is nothing to divide by", () => {
    const s = summarize(base({ income: 0, prevExpense: 0 }));
    assert.equal(s.savingsRate, null);
    assert.equal(s.expenseChangePct, null);
    assert.equal(summarize(base({ income: 0, expense: 0 })).hasData, false);
  });
  it("lists the biggest categories with their share", () => {
    const s = summarize(base({ expense: 1000, categories: [cat("a", 100), cat("b", 600), cat("c", 300), cat("d", 50)] }));
    assert.deepEqual(s.top.map((t) => [t.name, Math.round(t.share)]), [["b", 60], ["c", 30], ["a", 10]]);
  });
  it("flags a category that is up 30% and by enough money, biggest rise first, never a new one", () => {
    const s = summarize(
      base({
        categories: [cat("food", 9000), cat("fuel", 2000), cat("tiny", 400), cat("new", 5000)],
        prevCategories: [cat("food", 5000), cat("fuel", 1900), cat("tiny", 100)],
      }),
    );
    assert.deepEqual(s.risers.map((r) => r.name), ["food"]);
    assert.equal(s.risers[0].delta, 4000);
    assert.equal(Math.round(s.risers[0].percent), 80);
  });
  it("uses a smaller money threshold for a week than for a month", () => {
    const input = { categories: [cat("food", 1000)], prevCategories: [cat("food", 600)] };
    assert.equal(summarize(base({ kind: "week", ...input })).risers.length, 1);
    assert.equal(summarize(base({ kind: "month", ...input })).risers.length, 0);
  });
  it("tips: overspending first, then the riser, then concentration", () => {
    const s = summarize(base({ income: 10000, expense: 15000, categories: [cat("rent", 9000), cat("food", 6000)], prevCategories: [cat("rent", 9000), cat("food", 3000)] }));
    assert.deepEqual(s.tips.map((t) => t.key), ["overspent", "riser", "concentrated"]);
    assert.equal(s.tips[0].amounts[0], 5000);
    assert.equal(s.tips[1].amounts[0], 3000);
  });
  it("does not repeat the riser as a concentration tip", () => {
    const s = summarize(base({ income: 100000, expense: 10000, categories: [cat("food", 9000)], prevCategories: [cat("food", 5000)] }));
    assert.deepEqual(s.tips.map((t) => t.key), ["riser"]);
  });
  it("suggests saving 20% when the rate is between 0 and 20, with the gap in money", () => {
    const s = summarize(base({ income: 10000, expense: 9000 }));
    const tip = s.tips.find((t) => t.key === "saveMore");
    assert.deepEqual(tip?.amounts, [1000, 2000]);
  });
  it("points at a goal's monthly need, and says well done when nothing needs fixing", () => {
    assert.deepEqual(summarize(base({ goals: [{ name: "Bike", perMonth: null }, { name: "Laptop", perMonth: 4000 }] })).tips.find((t) => t.key === "goal")?.name, "Laptop");
    assert.deepEqual(summarize(base()).tips.map((t) => t.key), ["good"]);
  });
  it("never gives more than four tips", () => {
    const s = summarize(base({ income: 10000, expense: 15000, categories: [cat("rent", 9000), cat("food", 6000)], prevCategories: [cat("food", 3000)], goals: [{ name: "x", perMonth: 100 }] }));
    assert.ok(s.tips.length <= 4);
  });
});
