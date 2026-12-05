import { test } from "node:test";
import assert from "node:assert/strict";
import { allocatePayment, buildPeople, inRange, personKey, summarizeDebts, withRunningBalance, type DebtRow, type PaymentRow } from "./people";

const debt = (id: string, name: string, direction: "lent" | "borrowed", principal: number, paid: number, created: string, due: string | null = null): DebtRow => ({
  id, person_name: name, direction, principal, paid_amount: paid, due_date: due, notes: null, created_at: created,
});
const pay = (id: string, debtId: string, amount: number, date: string): PaymentRow => ({ id, debt_id: debtId, amount, payment_date: date, created_at: `${date}T10:00:00Z` });
const day = (iso: string) => iso.slice(0, 10);

test("personKey ignores case and spacing", () => {
  assert.equal(personKey("  Rahim  Uddin "), personKey("rahim uddin"));
  assert.notEqual(personKey("Rahim"), personKey("Karim"));
});

test("one person gets one row, with the first spelling, and a net balance", () => {
  const people = buildPeople(
    [debt("a", "Rahim", "lent", 5000, 3000, "2026-11-02T08:00:00Z"), debt("b", "rahim ", "lent", 2000, 0, "2026-11-20T08:00:00Z"), debt("c", "Karim", "borrowed", 10000, 4000, "2026-10-15T08:00:00Z")],
    [pay("p1", "a", 3000, "2026-12-01"), pay("p2", "c", 4000, "2026-11-30")],
    day,
  );
  assert.equal(people.length, 2);
  const rahim = people.find((p) => p.key === "rahim")!;
  assert.equal(rahim.name, "Rahim");
  assert.equal(rahim.balance, 4000);
  assert.equal(rahim.openLent, 4000);
  assert.deepEqual(rahim.events.map((e) => e.kind), ["gave", "gave", "recv"]);
  assert.equal(people.find((p) => p.key === "karim")!.balance, -6000);
});

test("lent and borrowed with the same person net out", () => {
  const [p] = buildPeople([debt("a", "Sadia", "lent", 1500, 0, "2026-12-03T00:00:00Z"), debt("b", "Sadia", "borrowed", 1500, 0, "2026-12-04T00:00:00Z")], [], day);
  assert.equal(p.balance, 0);
});

test("nearest due date counts only loans still open", () => {
  const [p] = buildPeople([debt("a", "Tanvir", "lent", 100, 100, "2026-01-01T00:00:00Z", "2026-02-01"), debt("b", "Tanvir", "lent", 100, 0, "2026-01-02T00:00:00Z", "2026-03-01")], [], day);
  assert.equal(p.dueDate, "2026-03-01");
});

test("running balance counts from the first record, filtering keeps it", () => {
  const [p] = buildPeople([debt("a", "Rahim", "lent", 5000, 0, "2026-10-01T00:00:00Z"), debt("b", "Rahim", "lent", 800, 0, "2026-11-28T00:00:00Z")], [pay("p", "a", 1000, "2026-11-10")], day);
  const lines = withRunningBalance(p.events);
  assert.deepEqual(lines.map((l) => l.balance), [5000, 4000, 4800]);
  const nov = inRange(lines, { from: "2026-11-01", to: "2026-11-30" });
  assert.deepEqual(nov.map((l) => l.balance), [4000, 4800]);
  assert.equal(inRange(lines, null).length, 3);
});

test("a repayment is split over open loans, oldest first, and refuses more than owed", () => {
  const open = [{ id: "a", remaining: 1000 }, { id: "b", remaining: 2000 }];
  assert.deepEqual(allocatePayment(open, 2500), [{ debtId: "a", amount: 1000 }, { debtId: "b", amount: 1500 }]);
  assert.deepEqual(allocatePayment(open, 500), [{ debtId: "a", amount: 500 }]);
  assert.equal(allocatePayment(open, 3000.01), null);
  assert.equal(allocatePayment(open, 0), null);
  assert.deepEqual(allocatePayment([{ id: "x", remaining: 0.1 }, { id: "y", remaining: 0.2 }], 0.3), [{ debtId: "x", amount: 0.1 }, { debtId: "y", amount: 0.2 }]);
});

test("the summary counts people once and nets someone who is on both sides", () => {
  const people = buildPeople(
    [
      debt("a", "Rahim", "lent", 5000, 0, "2026-11-01T00:00:00Z", "2026-11-30"),
      debt("b", "Rahim", "lent", 2000, 0, "2026-11-02T00:00:00Z"),
      debt("c", "Karim", "borrowed", 10000, 4000, "2026-10-01T00:00:00Z"),
      debt("d", "Sadia", "lent", 1500, 0, "2026-12-03T00:00:00Z"),
      debt("e", "Sadia", "borrowed", 500, 0, "2026-12-04T00:00:00Z"),
      debt("f", "Tanvir", "lent", 800, 800, "2026-09-01T00:00:00Z", "2026-09-30"),
    ],
    [pay("p", "c", 4000, "2026-11-30"), pay("q", "f", 800, "2026-10-10")],
    day,
  );
  const s = summarizeDebts(people, "2026-12-05");
  assert.deepEqual(s.owedToMe, { amount: 8000, count: 2, overdue: 1 });
  assert.deepEqual(s.iOwe, { amount: 6000, count: 1, overdue: 0 });
});
