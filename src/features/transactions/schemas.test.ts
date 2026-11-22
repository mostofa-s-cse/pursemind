import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { transactionSchema } from "./schemas";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const base = { type: "expense", accountId: A, amount: "500", date: "2026-11-19" };
const parse = (over: Record<string, unknown>) => transactionSchema.safeParse({ ...base, ...over });
const splitsError = (r: ReturnType<typeof parse>) => (r.success ? null : r.error.issues.find((i) => i.path[0] === "splits")?.message);

describe("transaction splits", () => {
  it("accepts lines that add up to the total", () => {
    const r = parse({ splits: [{ categoryId: A, accountId: A, amount: "300" }, { categoryId: B, accountId: A, amount: "200" }] });
    assert.equal(r.success, true);
    assert.deepEqual(r.data?.splits?.map((s) => s.amount), [300, 200]);
  });
  it("compares in paisa so 0.1 + 0.2 equals 0.3", () => {
    assert.equal(parse({ amount: "0.3", splits: [{ categoryId: A, accountId: A, amount: "0.1" }, { categoryId: B, accountId: A, amount: "0.2" }] }).success, true);
  });
  it("rejects lines that do not add up", () => {
    assert.equal(splitsError(parse({ splits: [{ categoryId: A, accountId: A, amount: "300" }, { categoryId: B, accountId: A, amount: "100" }] })), "validation.splitsMismatch");
  });
  it("rejects a repeated category", () => {
    assert.equal(splitsError(parse({ splits: [{ categoryId: A, accountId: A, amount: "300" }, { categoryId: A, accountId: A, amount: "200" }] })), "validation.splitsDuplicate");
  });
  it("rejects a single line and more than 20", () => {
    assert.equal(parse({ splits: [{ categoryId: A, accountId: A, amount: "500" }] }).success, false);
    const many = Array.from({ length: 21 }, (_, i) => ({ categoryId: crypto.randomUUID(), accountId: A, amount: i === 0 ? "480" : "1" }));
    assert.equal(parse({ splits: many }).success, false);
  });
  it("rejects splits on income and adjustment", () => {
    const splits = [{ categoryId: A, accountId: A, amount: "300" }, { categoryId: B, accountId: A, amount: "200" }];
    assert.equal(splitsError(parse({ type: "income", splits })), "validation.categoryMismatch");
    assert.equal(splitsError(parse({ type: "adjustment", splits })), "validation.categoryMismatch");
  });
  it("allows a plain transaction without splits", () => {
    assert.equal(parse({}).success, true);
  });
});
