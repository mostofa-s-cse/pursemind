import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allocation, avgDaily, heatmapWeeks, pctChange, priorRange, savingsRate, topSpendDay, weekdayAverages, categoryDeltas, formatDeltaPct, greetingKey, paceChange, paceSeries, projectMonthEnd, setupSteps } from "./dashboard-insights";

describe("priorRange", () => {
  it("is the period of the same length right before", () => {
    assert.deepEqual(priorRange({ from: "2026-11-01", to: "2026-11-30" }), { from: "2026-10-02", to: "2026-10-31" });
    assert.deepEqual(priorRange({ from: "2026-11-05", to: "2026-11-05" }), { from: "2026-11-04", to: "2026-11-04" });
    assert.deepEqual(priorRange({ from: "2026-01-01", to: "2026-12-31" }), { from: "2025-01-01", to: "2025-12-31" });
  });
});

describe("pctChange", () => {
  it("is the percent change, rounded to one decimal", () => {
    assert.equal(pctChange(150, 100), 50);
    assert.equal(pctChange(75, 100), -25);
    assert.equal(pctChange(1, 3), -66.7);
    assert.equal(pctChange(100, 100), 0);
  });
  it("is null when there is nothing to compare with", () => {
    assert.equal(pctChange(50, 0), null);
    assert.equal(pctChange(0, 0), null);
  });
});

describe("savingsRate and avgDaily", () => {
  it("savings rate is the share of income kept, null without income, negative when overspent", () => {
    assert.equal(savingsRate(1000, 750), 25);
    assert.equal(savingsRate(1000, 1200), -20);
    assert.equal(savingsRate(0, 50), null);
  });
  it("average per day over the days in the range", () => {
    assert.equal(avgDaily(3000, 30), 100);
    assert.equal(avgDaily(100, 0), 0);
  });
});

describe("topSpendDay", () => {
  it("is the day with the highest spending, null when nothing was spent", () => {
    assert.deepEqual(topSpendDay(new Map([["2026-11-01", 10], ["2026-11-02", 90], ["2026-11-03", 40]])), { date: "2026-11-02", value: 90 });
    assert.equal(topSpendDay(new Map()), null);
    assert.equal(topSpendDay(new Map([["2026-11-01", 0]])), null);
  });
});

describe("allocation", () => {
  it("gives each positive part its share of the total, in order, summing to 100", () => {
    const r = allocation([{ key: "bank", value: 300 }, { key: "cash", value: 100 }, { key: "debt", value: -50 }, { key: "zero", value: 0 }]);
    assert.deepEqual(r.map((p) => [p.key, p.percent]), [["bank", 75], ["cash", 25]]);
  });
  it("is empty when there is nothing positive", () => {
    assert.deepEqual(allocation([{ key: "a", value: 0 }]), []);
  });
});

describe("heatmapWeeks", () => {
  // 2026-11-05 is a Thursday. Weeks run Saturday to Friday, like the calendar page.
  const daily = new Map([["2026-11-05", 100], ["2026-11-04", 50], ["2026-10-31", 10]]);
  const weeks = heatmapWeeks(daily, "2026-11-05", 3);
  it("returns the asked number of weeks of 7 days, ending with the week of the end date", () => {
    assert.equal(weeks.length, 3);
    assert.ok(weeks.every((w) => w.length === 7));
    assert.equal(weeks[2][0].date, "2026-10-31"); // Saturday
    assert.equal(weeks[2][6].date, "2026-11-06"); // Friday, still in the future
  });
  it("marks future days, scales levels by the busiest day, and keeps zero as level 0", () => {
    assert.equal(weeks[2][6].future, true);
    assert.equal(weeks[2][5].future, false);
    const byDate = Object.fromEntries(weeks.flat().map((c) => [c.date, c]));
    assert.equal(byDate["2026-11-05"].level, 4);
    assert.equal(byDate["2026-11-04"].level, 2);
    assert.equal(byDate["2026-10-31"].level, 1);
    assert.equal(byDate["2026-11-02"].level, 0);
  });
});

describe("weekdayAverages", () => {
  it("averages spending per weekday (Saturday first) over the past days only", () => {
    // 2026-11-05 is a Thursday: index 5. Two weeks: Sat 10-24 .. Fri 10-30, Sat 10-31 .. Fri 11-06 (Fri 11-06 is future).
    const daily = new Map([["2026-10-24", 100], ["2026-10-31", 300], ["2026-11-05", 90], ["2026-10-29", 10]]);
    const avg = weekdayAverages(heatmapWeeks(daily, "2026-11-05", 2));
    assert.equal(avg.length, 7);
    assert.deepEqual(avg[0], { index: 0, avg: 200 }); // two Saturdays: (100 + 300) / 2
    assert.deepEqual(avg[5], { index: 5, avg: 50 }); // two Thursdays: (10 + 90) / 2
    assert.deepEqual(avg[6], { index: 6, avg: 0 }); // one Friday that is past, none spent
  });
});

describe("paceSeries", () => {
  const range = { from: "2026-11-01", to: "2026-11-04" };
  const prior = { from: "2026-10-28", to: "2026-10-31" };
  const series = paceSeries({
    current: new Map([["2026-11-01", 10], ["2026-11-03", 5]]),
    previous: new Map([["2026-10-28", 20], ["2026-10-30", 20]]),
    range,
    prior,
    today: "2026-11-03",
  });
  it("is the running total of spending for each day of the period against the same day of the period before", () => {
    assert.deepEqual(series, [
      { day: 1, date: "2026-11-01", current: 10, previous: 20 },
      { day: 2, date: "2026-11-02", current: 10, previous: 20 },
      { day: 3, date: "2026-11-03", current: 15, previous: 40 },
      { day: 4, date: "2026-11-04", current: null, previous: 40 },
    ]);
  });
  it("paceChange compares today's running total with the previous period at the same point", () => {
    assert.equal(paceChange(series), -62.5); // 15 against 40
    assert.equal(paceChange(paceSeries({ current: new Map(), previous: new Map(), range, prior, today: "2026-11-03" })), null);
  });
});

describe("projectMonthEnd", () => {
  it("is the balance, plus what is scheduled to come in, minus what is scheduled to go out, minus the usual daily spending for the days left", () => {
    assert.equal(projectMonthEnd({ balance: 10000, scheduledIn: 3000, scheduledOut: 1200, avgDailySpend: 100, daysLeft: 10 }), 10800);
    assert.equal(projectMonthEnd({ balance: 500, scheduledIn: 0, scheduledOut: 0, avgDailySpend: 100, daysLeft: 0 }), 500);
  });
});

describe("categoryDeltas", () => {
  it("is each category's change against the period before, null for a category that had no spending then", () => {
    const m = categoryDeltas(
      [{ categoryId: "food", total: 150 }, { categoryId: "bus", total: 40 }, { categoryId: null, total: 10 }],
      [{ categoryId: "food", total: 100 }, { categoryId: "bus", total: 80 }],
    );
    assert.equal(m.get("food"), 50);
    assert.equal(m.get("bus"), -50);
    assert.equal(m.get(null), null);
  });
});

describe("greetingKey", () => {
  it("picks morning, afternoon, evening or night from the hour", () => {
    assert.deepEqual([4, 5, 11, 12, 16, 17, 20, 21, 23, 0].map(greetingKey), ["night", "morning", "morning", "afternoon", "afternoon", "evening", "evening", "night", "night", "night"]);
  });
});

describe("setupSteps", () => {
  it("lists the first steps with which are done, and counts them", () => {
    const r = setupSteps({ transactions: true, budget: false, goal: true, recurring: false });
    assert.deepEqual(r.steps.map((x) => [x.key, x.done]), [["transaction", true], ["budget", false], ["goal", true], ["recurring", false]]);
    assert.equal(r.done, 2);
    assert.equal(r.total, 4);
    assert.equal(setupSteps({ transactions: true, budget: true, goal: true, recurring: true }).done, 4);
  });
});

describe("formatDeltaPct", () => {
  it("shows the sign and one decimal, drops a needless .0, and caps huge swings", () => {
    assert.equal(formatDeltaPct(12.5, "en"), "+12.5%");
    assert.equal(formatDeltaPct(-8, "en"), "-8%");
    assert.equal(formatDeltaPct(0, "en"), "0%");
    assert.equal(formatDeltaPct(3224.6, "en"), "+999%+");
    assert.equal(formatDeltaPct(-5000, "en"), "-999%+");
    assert.equal(formatDeltaPct(-12.5, "bn"), "-১২.৫%");
  });
});
