import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { today } from "@/lib/dates";
import { billDueRow, todoDueRow, todoDueWindow } from "./notification-rows";

describe("billDueRow", () => {
  it("never stores the amount: notifications are plaintext in the database", () => {
    const row = billDueRow("u1", { id: "r1", description: "House rent", next_run_date: "2026-11-15", amount: 18000 } as never);
    assert.equal(row.type, "bill_due");
    assert.deepEqual(JSON.parse(row.body), { name: "House rent", date: "2026-11-15" });
    assert.equal(row.body.includes("18000"), false);
    assert.equal(row.dedupe_key, "bill:r1:2026-11-15");
  });
});

describe("todoDueRow", () => {
  it("builds one reminder per todo and due date, linking to /todos", () => {
    const row = todoDueRow("u1", { id: "t1", title: "bKash bill dao", due_date: "2026-11-26" });
    assert.equal(row.type, "todo_due");
    assert.equal(row.title, "notifications.todoDue");
    assert.equal(row.link, "/todos");
    assert.deepEqual(JSON.parse(row.body), { name: "bKash bill dao", date: "2026-11-26" });
    assert.equal(row.dedupe_key, "todo:t1:2026-11-26");
  });
  it("gets a new dedupe key when the due date moves", () => {
    assert.notEqual(todoDueRow("u", { id: "t", title: "x", due_date: "2026-11-26" }).dedupe_key, todoDueRow("u", { id: "t", title: "x", due_date: "2026-11-27" }).dedupe_key);
  });
});

describe("todoDueWindow", () => {
  it("covers today and the 7 days before it", () => {
    assert.deepEqual(todoDueWindow("2026-11-26"), { from: "2026-11-19", to: "2026-11-26" });
  });
  it("crosses a month boundary", () => {
    assert.deepEqual(todoDueWindow("2026-12-03"), { from: "2026-11-26", to: "2026-12-03" });
  });
});

describe("today (Dhaka)", () => {
  it("is already the next day at 18:30 UTC, because Dhaka is UTC+6", () => {
    assert.equal(today(new Date("2026-11-25T18:30:00Z")), "2026-11-26");
    assert.equal(today(new Date("2026-11-25T17:59:00Z")), "2026-11-25");
  });
});
