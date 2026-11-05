import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sparkPath } from "./sparkline-path";

describe("sparkPath", () => {
  it("needs at least two points", () => {
    assert.equal(sparkPath([], 100, 40), null);
    assert.equal(sparkPath([5], 100, 40), null);
  });
  it("maps the smallest value to the bottom, the largest to the top, and spans the full width", () => {
    const p = sparkPath([10, 30, 20], 100, 40, 4)!;
    assert.deepEqual(p.points[0], { x: 0, y: 36 });
    assert.deepEqual(p.points[1], { x: 50, y: 4 });
    assert.deepEqual(p.points[2], { x: 100, y: 20 });
    assert.deepEqual(p.last, { x: 100, y: 20 });
  });
  it("draws a flat series as a line in the middle instead of dividing by zero", () => {
    const p = sparkPath([7, 7, 7], 100, 40, 4)!;
    assert.ok(p.points.every((pt) => pt.y === 20));
  });
  it("builds a smooth line and a closed area under it", () => {
    const p = sparkPath([1, 3, 2, 4], 120, 40)!;
    assert.match(p.line, /^M0,[\d.]+ C/);
    assert.ok(p.area.startsWith(p.line));
    assert.ok(p.area.endsWith("L120,40 L0,40 Z"));
    assert.equal(/NaN|Infinity/.test(p.line + p.area), false);
  });
});
