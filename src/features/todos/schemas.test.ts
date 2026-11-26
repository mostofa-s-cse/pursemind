import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { todoSchema } from "./schemas";

describe("todoSchema", () => {
  it("trims the title and accepts no date", () => {
    const r = todoSchema.parse({ title: "  Pay bKash bill ", dueDate: null });
    assert.equal(r.title, "Pay bKash bill");
    assert.equal(r.dueDate, null);
  });
  it("treats an empty date string as no date", () => {
    assert.equal(todoSchema.parse({ title: "x", dueDate: "" }).dueDate, null);
  });
  it("rejects a blank title and one over 200 characters", () => {
    assert.equal(todoSchema.safeParse({ title: "   ", dueDate: null }).success, false);
    assert.equal(todoSchema.safeParse({ title: "x".repeat(201), dueDate: null }).success, false);
    assert.equal(todoSchema.safeParse({ title: "x".repeat(200), dueDate: null }).success, true);
  });
  it("rejects a date that does not exist", () => {
    assert.equal(todoSchema.safeParse({ title: "x", dueDate: "2026-02-30" }).success, false);
    assert.equal(todoSchema.safeParse({ title: "x", dueDate: "2026-11-30" }).success, true);
  });
});
