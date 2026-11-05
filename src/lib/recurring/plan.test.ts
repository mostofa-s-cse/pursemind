import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { occurrenceId, planRecurring, type Rule } from "./plan";

const rule = (o: Partial<Rule> = {}): Rule => ({
  id: "r1", frequency: "monthly", interval_count: 1, next_run_date: "2026-08-15", end_date: null, is_active: true, ...o,
});

describe("planRecurring", () => {
  it("catches up every missed month (Aug, Sep, Oct) and moves the schedule past today", () => {
    const p = planRecurring(rule(), "2026-10-28");
    assert.deepEqual(p.dates, ["2026-08-15", "2026-09-15", "2026-10-15"]);
    assert.equal(p.nextRunDate, "2026-11-15");
    assert.equal(p.isActive, true);
  });
  it("creates nothing when nothing is due", () => {
    const p = planRecurring(rule({ next_run_date: "2026-11-15" }), "2026-10-28");
    assert.deepEqual(p.dates, []);
    assert.equal(p.nextRunDate, "2026-11-15");
  });
  it("stops at end_date and switches the rule off", () => {
    const p = planRecurring(rule({ end_date: "2026-09-20" }), "2026-10-28");
    assert.deepEqual(p.dates, ["2026-08-15", "2026-09-15"]);
    assert.equal(p.nextRunDate, "2026-10-15");
    assert.equal(p.isActive, false);
  });
  it("steps daily, weekly and yearly by interval_count", () => {
    assert.deepEqual(planRecurring(rule({ frequency: "daily", interval_count: 2, next_run_date: "2026-10-24" }), "2026-10-28").dates, ["2026-10-24", "2026-10-26", "2026-10-28"]);
    assert.deepEqual(planRecurring(rule({ frequency: "weekly", next_run_date: "2026-10-07" }), "2026-10-28").dates, ["2026-10-07", "2026-10-14", "2026-10-21", "2026-10-28"]);
    assert.deepEqual(planRecurring(rule({ frequency: "yearly", next_run_date: "2024-10-01" }), "2026-10-28").dates, ["2024-10-01", "2025-10-01", "2026-10-01"]);
  });
  it("clamps a month-end start the way Postgres did (Jan 31 -> Feb 28 -> Mar 28)", () => {
    assert.deepEqual(planRecurring(rule({ next_run_date: "2026-01-31" }), "2026-03-30").dates, ["2026-01-31", "2026-02-28", "2026-03-28"]);
  });
  it("does nothing for an inactive rule", () => {
    assert.deepEqual(planRecurring(rule({ is_active: false }), "2026-10-28").dates, []);
  });
});

describe("occurrenceId", () => {
  it("is stable for the same rule and date and different otherwise, so a retry cannot double-post", () => {
    assert.equal(occurrenceId("r1", "2026-08-15"), occurrenceId("r1", "2026-08-15"));
    assert.notEqual(occurrenceId("r1", "2026-08-15"), occurrenceId("r1", "2026-09-15"));
    assert.notEqual(occurrenceId("r1", "2026-08-15"), occurrenceId("r2", "2026-08-15"));
    assert.match(occurrenceId("r1", "2026-08-15"), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});
