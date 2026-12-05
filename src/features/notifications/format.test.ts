import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { dayGroup, decodeCursor, encodeCursor, messageParams, relativeTime, toneOf } from "./format";

const id = "11111111-1111-4111-8111-111111111111";
const fmt = { date: (d: string) => `D(${d})`, money: (n: number) => `M(${n})` };

describe("todo_due message", () => {
  it("passes the todo title as name and the due date to the template", () => {
    const p = messageParams(JSON.stringify({ name: "Bank e jao", date: "2026-11-26" }), "en", fmt);
    assert.equal(p.name, "Bank e jao");
    assert.equal(p.date, "D(2026-11-26)");
  });
});

describe("summary messages", () => {
  it("passes the period dates, and has no amount in it", () => {
    const p = messageParams(JSON.stringify({ from: "2026-11-28", to: "2026-12-04" }), "en", fmt);
    assert.equal(p.from, "D(2026-11-28)");
    assert.equal(p.to, "D(2026-12-04)");
    assert.equal(p.amount, "");
  });
  it("has a tone for the summary types", () => {
    assert.equal(toneOf("summary"), "info");
    assert.equal(toneOf("ai_summary"), "success");
  });
});

describe("notification helpers", () => {
  it("cursor round-trips and rejects anything else", () => {
    const at = "2026-10-30T10:15:30.123456+00:00";
    assert.deepEqual(decodeCursor(encodeCursor({ created_at: at, id })), { createdAt: at, id });
    for (const bad of [null, undefined, "", "!!!", Buffer.from("x|y").toString("base64url"), "a".repeat(300)]) assert.equal(decodeCursor(bad), null);
  });

  it("builds message params from the JSON body, picking the Bangla name in bn", () => {
    const body = JSON.stringify({ name: "Rent", nameBn: "ভাড়া", amount: 18000, date: "2026-11-01", percent: 80 });
    assert.deepEqual(messageParams(body, "en", fmt), { name: "Rent", percent: 80, date: "D(2026-11-01)", from: "", to: "", amount: "M(18000)" });
    assert.equal(messageParams(body, "bn", fmt).name, "ভাড়া");
    assert.deepEqual(messageParams("not json", "en", fmt), {});
    assert.deepEqual(messageParams(null, "en", fmt), { name: "", percent: undefined, date: "", from: "", to: "", amount: "" });
  });

  it("groups by day in Dhaka time, not UTC", () => {
    const now = new Date("2026-10-30T02:00:00+06:00"); // still Oct 29 in UTC
    assert.equal(dayGroup("2026-10-30T00:30:00+06:00", now), "today");
    assert.equal(dayGroup("2026-10-29T23:00:00+06:00", now), "yesterday");
    assert.equal(dayGroup("2026-10-20T12:00:00+06:00", now), "earlier");
  });

  it("relative time stops after a week and knows the types", () => {
    const now = new Date("2026-10-30T12:00:00Z");
    assert.match(relativeTime("2026-10-30T11:55:00Z", "en", now) ?? "", /5 min/);
    assert.equal(relativeTime("2026-10-01T12:00:00Z", "en", now), null);
    assert.equal(toneOf("budget_exceeded"), "expense");
    assert.equal(toneOf("todo_due"), "warning");
    assert.equal(toneOf("whatever"), "neutral");
  });
});
