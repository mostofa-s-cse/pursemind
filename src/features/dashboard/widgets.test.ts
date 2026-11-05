import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { WIDGET_IDS, parseHidden, toPrefs, widgetsInput } from "./widgets";

describe("parseHidden", () => {
  it("reads the hidden widgets from the saved preferences", () => {
    assert.deepEqual(parseHidden({ hidden: ["heatmap", "goals"] }), ["goals", "heatmap"]); // in registry order
  });
  it("ignores anything that is not a list of known widget ids, and duplicates", () => {
    assert.deepEqual(parseHidden(null), []);
    assert.deepEqual(parseHidden(undefined), []);
    assert.deepEqual(parseHidden("heatmap"), []);
    assert.deepEqual(parseHidden({ hidden: "heatmap" }), []);
    assert.deepEqual(parseHidden({ hidden: ["nope", 5, null, "debts", "debts"] }), ["debts"]);
    assert.deepEqual(parseHidden({}), []);
  });
});

describe("toPrefs", () => {
  it("is null when nothing is hidden, so the default layout stores nothing", () => {
    assert.equal(toPrefs([]), null);
    assert.deepEqual(toPrefs(["goals"]), { hidden: ["goals"] });
  });
});

describe("widgetsInput", () => {
  it("accepts a list of known ids and rejects unknown ones or too many", () => {
    assert.equal(widgetsInput.safeParse({ hidden: ["goals"] }).success, true);
    assert.equal(widgetsInput.safeParse({ hidden: [] }).success, true);
    assert.equal(widgetsInput.safeParse({ hidden: ["hacker"] }).success, false);
    assert.equal(widgetsInput.safeParse({ hidden: [...WIDGET_IDS, ...WIDGET_IDS] }).success, false);
    assert.equal(widgetsInput.safeParse({}).success, false);
  });
});
