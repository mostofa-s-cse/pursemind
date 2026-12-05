import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countTodos, daysUntil, groupTodos, type Todo } from "./todos-core";

const todo = (id: string, over: Partial<Todo> = {}): Todo => ({ id, title: id, dueDate: null, done: false, doneAt: null, createdAt: "2026-11-01T00:00:00Z", ...over });

describe("groupTodos", () => {
  const today = "2026-11-26";
  it("splits open todos into overdue, today, upcoming and no date", () => {
    const g = groupTodos(
      [todo("late", { dueDate: "2026-11-25" }), todo("now", { dueDate: "2026-11-26" }), todo("soon", { dueDate: "2026-11-27" }), todo("whenever")],
      today,
    );
    assert.deepEqual(g.overdue.map((t) => t.id), ["late"]);
    assert.deepEqual(g.today.map((t) => t.id), ["now"]);
    assert.deepEqual(g.upcoming.map((t) => t.id), ["soon"]);
    assert.deepEqual(g.noDate.map((t) => t.id), ["whenever"]);
    assert.deepEqual(g.done, []);
  });
  it("puts a done todo only in done, whatever its date", () => {
    const g = groupTodos([todo("d", { done: true, doneAt: "2026-11-20T00:00:00Z", dueDate: "2026-11-01" })], today);
    assert.deepEqual(g.done.map((t) => t.id), ["d"]);
    assert.equal(g.overdue.length + g.today.length + g.upcoming.length + g.noDate.length, 0);
  });
  it("orders overdue oldest first, upcoming soonest first, done most recently completed first", () => {
    const g = groupTodos(
      [
        todo("o2", { dueDate: "2026-11-24" }), todo("o1", { dueDate: "2026-11-20" }),
        todo("u2", { dueDate: "2026-12-05" }), todo("u1", { dueDate: "2026-11-28" }),
        todo("a", { done: true, doneAt: "2026-11-10T00:00:00Z" }), todo("b", { done: true, doneAt: "2026-11-12T00:00:00Z" }),
      ],
      today,
    );
    assert.deepEqual(g.overdue.map((t) => t.id), ["o1", "o2"]);
    assert.deepEqual(g.upcoming.map((t) => t.id), ["u1", "u2"]);
    assert.deepEqual(g.done.map((t) => t.id), ["b", "a"]);
  });
  it("gives five empty groups for an empty list", () => {
    assert.deepEqual(groupTodos([], today), { overdue: [], today: [], upcoming: [], noDate: [], done: [] });
  });
});

describe("daysUntil", () => {
  it("counts whole days, negative when overdue, across month ends", () => {
    assert.equal(daysUntil("2026-12-05", "2026-12-05"), 0);
    assert.equal(daysUntil("2026-12-06", "2026-12-05"), 1);
    assert.equal(daysUntil("2026-12-03", "2026-12-05"), -2);
    assert.equal(daysUntil("2027-01-02", "2026-12-30"), 3);
  });
});

describe("countTodos", () => {
  it("matches the groups", () => {
    const g = groupTodos(
      [todo("a", { dueDate: "2026-12-01" }), todo("b", { dueDate: "2026-12-05" }), todo("c", { dueDate: "2026-12-09" }), todo("d"), todo("e", { dueDate: "2026-11-20", done: true, doneAt: "2026-12-01T00:00:00Z" })],
      "2026-12-05",
    );
    assert.deepEqual(countTodos(g), { open: 4, done: 1, overdue: 1, today: 1 });
  });
});
