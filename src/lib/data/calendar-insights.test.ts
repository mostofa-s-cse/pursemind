import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calendarHeat, monthCells, monthSummary } from "./calendar-insights";

describe("monthCells", () => {
  const cells = monthCells("2026-10-01"); // 1 October 2026 is a Thursday
  it("starts the week on Saturday, pads the first and last week, and has whole weeks only", () => {
    assert.equal(cells.length % 7, 0);
    assert.deepEqual(cells.slice(0, 5), [null, null, null, null, null]); // Sat Sun Mon Tue Wed are blank
    assert.equal(cells[5]?.date, "2026-10-01");
    assert.equal(cells.filter(Boolean).length, 31);
    assert.equal(cells.length, 42);
  });
  it("numbers the days and marks Friday and Saturday as the weekend", () => {
    const by = Object.fromEntries(cells.filter((c) => c).map((c) => [c!.date, c!]));
    assert.equal(by["2026-10-31"].day, 31);
    assert.equal(by["2026-10-02"].weekend, true); // Friday
    assert.equal(by["2026-10-03"].weekend, true); // Saturday
    assert.equal(by["2026-10-04"].weekend, false); // Sunday
    assert.equal(by["2026-10-01"].weekend, false); // Thursday
  });
  it("a month that fits exactly needs no padding", () => {
    // February 2026 starts on a Sunday; Saturday-first that is one blank, 28 days, 29 cells, padded to 35
    const feb = monthCells("2026-02-01");
    assert.equal(feb.length, 35);
    assert.equal(feb.filter(Boolean).length, 28);
  });
});

describe("calendarHeat", () => {
  it("scales a day's spending against the busiest day of the month, zero stays zero", () => {
    assert.equal(calendarHeat(0, 100), 0);
    assert.equal(calendarHeat(100, 100), 4);
    assert.equal(calendarHeat(50, 100), 2);
    assert.equal(calendarHeat(1, 100), 1);
    assert.equal(calendarHeat(10, 0), 0);
  });
});

describe("monthSummary", () => {
  const flow = [
    { bucket: "2026-10-01", income: 100, expense: 0 },
    { bucket: "2026-10-02", income: 0, expense: 40 },
    { bucket: "2026-10-03", income: 0, expense: 90 },
    { bucket: "2026-10-04", income: 0, expense: 0 },
  ];
  it("totals the month, counts the days with spending and finds the biggest one", () => {
    assert.deepEqual(monthSummary(flow), { income: 100, expense: 130, net: -30, spendDays: 2, topDays: [{ date: "2026-10-03", value: 90 }, { date: "2026-10-02", value: 40 }], maxExpense: 90 });
  });
  it("is all zero for a month with nothing in it", () => {
    assert.deepEqual(monthSummary([]), { income: 0, expense: 0, net: 0, spendDays: 0, topDays: [], maxExpense: 0 });
  });
});
