import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { balanceSeries, accountBalanceHistory, accountBalances, accountTotals, cashflow, categoryTotals, netWorthByMonth, transactionCount, expandByAccount, type TxP } from "./aggregates";

let n = 0;
const tx = (o: Partial<TxP> & { type: string; paisa: number; transaction_date: string }): TxP => ({
  id: `t${++n}`,
  account_id: "a1",
  category_id: null,
  is_outflow: false,
  ...o,
});

const txs: TxP[] = [
  tx({ type: "income", paisa: 100000, transaction_date: "2026-09-30" }),
  tx({ type: "expense", paisa: 1010, transaction_date: "2026-10-01", category_id: "food" }),
  tx({ type: "expense", paisa: 2020, transaction_date: "2026-10-02", category_id: "food" }),
  tx({ type: "expense", paisa: 500, transaction_date: "2026-10-02", category_id: "bus" }),
  tx({ type: "transfer", paisa: 7000, transaction_date: "2026-10-03", is_outflow: true }),
  tx({ type: "transfer", paisa: 7000, transaction_date: "2026-10-03", account_id: "a2" }),
  tx({ type: "income", paisa: 30, transaction_date: "2026-10-05", account_id: "a2" }),
];
const accounts = [
  { id: "a1", opening_paisa: 50000, is_active: true },
  { id: "a2", opening_paisa: 0, is_active: true },
];

describe("accountBalances", () => {
  it("is opening plus the signed sum, transfers move money, and an empty account keeps its opening", () => {
    const b = accountBalances([...accounts, { id: "a3", opening_paisa: 99, is_active: true }], txs);
    assert.equal(b.get("a1"), 50000 + 100000 - 1010 - 2020 - 500 - 7000);
    assert.equal(b.get("a2"), 7000 + 30);
    assert.equal(b.get("a3"), 99);
  });
  it("moves a split expense by its parent total only", () => {
    const split = tx({ type: "expense", paisa: 500, transaction_date: "2026-10-04", lines: [{ category_id: "food", paisa: 300 }, { category_id: "bus", paisa: 200 }] });
    assert.equal(accountBalances([{ id: "a1", opening_paisa: 1000, is_active: true }], [split]).get("a1"), 500);
  });
  it("is exact to the paisa", () => {
    const b = accountBalances([{ id: "a1", opening_paisa: 0, is_active: true }], [
      tx({ type: "income", paisa: 10, transaction_date: "2026-01-01" }),
      tx({ type: "income", paisa: 20, transaction_date: "2026-01-01" }),
    ]);
    assert.equal(b.get("a1"), 30);
  });
});

describe("categoryTotals", () => {
  it("sums one kind in the range, biggest first, excluding transfers", () => {
    const r = categoryTotals(txs, { from: "2026-10-01", to: "2026-10-31", kind: "expense" });
    assert.deepEqual(r, [
      { categoryId: "food", total: 3030, count: 2 },
      { categoryId: "bus", total: 500, count: 1 },
    ]);
  });
  it("respects the account and the date range (both ends inclusive)", () => {
    assert.deepEqual(categoryTotals(txs, { from: "2026-10-02", to: "2026-10-02", kind: "expense", accountId: "a1" }).map((r) => r.total), [2020, 500]);
    assert.deepEqual(categoryTotals(txs, { from: "2026-10-01", to: "2026-10-31", kind: "expense", accountId: "a2" }), []);
  });
  it("counts a split expense once per line and not under the parent category", () => {
    const split = tx({ type: "expense", paisa: 500, transaction_date: "2026-10-04", category_id: null, lines: [{ category_id: "food", paisa: 300 }, { category_id: "bus", paisa: 200 }] });
    const r = categoryTotals([split], { from: "2026-10-01", to: "2026-10-31", kind: "expense" });
    assert.deepEqual(r, [{ categoryId: "food", total: 300, count: 1 }, { categoryId: "bus", total: 200, count: 1 }]);
  });
  it("puts a line whose category was deleted in the uncategorized bucket and still filters the parent", () => {
    const split = tx({ type: "expense", paisa: 500, transaction_date: "2026-10-04", lines: [{ category_id: "food", paisa: 300 }, { category_id: null, paisa: 200 }] });
    assert.deepEqual(categoryTotals([split], { from: "2026-10-01", to: "2026-10-31", kind: "expense" }), [{ categoryId: "food", total: 300, count: 1 }, { categoryId: null, total: 200, count: 1 }]);
    assert.deepEqual(categoryTotals([split], { from: "2026-11-01", to: "2026-11-30", kind: "expense" }), []);
    assert.deepEqual(categoryTotals([split], { from: "2026-10-01", to: "2026-10-31", kind: "expense", accountId: "a2" }), []);
  });
});

describe("transactionCount", () => {
  it("counts a split expense once while categoryTotals counts each line", () => {
    const split = tx({ type: "expense", paisa: 500, transaction_date: "2026-10-04", lines: [{ category_id: "food", paisa: 300 }, { category_id: "bus", paisa: 200 }] });
    const single = tx({ type: "expense", paisa: 100, transaction_date: "2026-10-05", category_id: "rent" });
    const o = { from: "2026-10-01", to: "2026-10-31", kind: "expense" as const };
    assert.deepEqual(categoryTotals([split, single], o).map((r) => r.count), [1, 1, 1]);
    assert.equal(transactionCount([split, single], o), 2);
    assert.equal(transactionCount([split, single], { ...o, accountId: "a2" }), 0);
    assert.equal(transactionCount([split, single], { ...o, kind: "income" }), 0);
    assert.equal(transactionCount([split, single], { ...o, from: "2026-11-01", to: "2026-11-30" }), 0);
  });
});

describe("cashflow", () => {
  it("buckets by day, week (Monday) and month, income and expense only", () => {
    const day = cashflow(txs, { from: "2026-10-01", to: "2026-10-07", bucket: "day" });
    assert.deepEqual(day.find((d) => d.bucket === "2026-10-02"), { bucket: "2026-10-02", income: 0, expense: 2520 });
    assert.equal(day.some((d) => d.bucket === "2026-10-03"), false);
    const week = cashflow(txs, { from: "2026-09-28", to: "2026-10-11", bucket: "week" });
    assert.deepEqual(week, [
      { bucket: "2026-09-28", income: 100000, expense: 3530 },
      { bucket: "2026-10-05", income: 30, expense: 0 },
    ]);
    const month = cashflow(txs, { from: "2026-09-01", to: "2026-10-31", bucket: "month" });
    assert.deepEqual(month.map((m) => m.bucket), ["2026-09-01", "2026-10-01"]);
  });
});

describe("accountTotals", () => {
  it("returns income and expense per account in the range", () => {
    assert.deepEqual(accountTotals(txs, { from: "2026-10-01", to: "2026-10-31" }), {
      a1: { income: 0, expense: 3530 },
      a2: { income: 30, expense: 0 },
    });
  });
});

describe("accountBalanceHistory", () => {
  it("has one point per day, starting from opening plus everything before the range", () => {
    const h = accountBalanceHistory(50000, txs.filter((t) => t.account_id === "a1"), { from: "2026-10-01", to: "2026-10-04" });
    assert.deepEqual(h, [
      { day: "2026-10-01", balance: 150000 - 1010 },
      { day: "2026-10-02", balance: 150000 - 1010 - 2520 },
      { day: "2026-10-03", balance: 150000 - 1010 - 2520 - 7000 },
      { day: "2026-10-04", balance: 150000 - 1010 - 2520 - 7000 },
    ]);
  });
});

describe("netWorthByMonth", () => {
  it("is the balance at each of the last N month ends, active accounts only", () => {
    const r = netWorthByMonth(
      [...accounts, { id: "a9", opening_paisa: 777, is_active: false }],
      [...txs, tx({ type: "income", paisa: 5, transaction_date: "2026-10-05", account_id: "a9" })],
      3,
      "2026-10-20",
    );
    assert.deepEqual(r.map((m) => m.monthEnd), ["2026-08-31", "2026-09-30", "2026-10-31"]);
    assert.deepEqual(r.map((m) => m.balance), [50000, 150000, 150000 - 3530 + 30]);
  });
});

describe("balanceSeries", () => {
  it("is the combined balance of the active accounts at the end of each of the last N days", () => {
    const r = balanceSeries(
      [...accounts, { id: "a9", opening_paisa: 777, is_active: false }],
      [...txs, tx({ type: "income", paisa: 5, transaction_date: "2026-10-05", account_id: "a9" })],
      4,
      "2026-10-03",
    );
    assert.deepEqual(r.map((d) => d.day), ["2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03"]);
    // opening 50000 + 100000 income on 09-30; then -1010, -2520 (two expenses), transfers net to 0
    assert.deepEqual(r.map((d) => d.balance), [150000, 150000 - 1010, 150000 - 1010 - 2520, 150000 - 1010 - 2520]);
  });
  it("starts from everything before the first day shown", () => {
    const r = balanceSeries(accounts, txs, 1, "2026-10-02");
    assert.deepEqual(r, [{ day: "2026-10-02", balance: 150000 - 1010 - 2520 }]);
  });
});

describe("split expense paid from several accounts", () => {
  const split = () =>
    tx({
      type: "expense",
      paisa: 650,
      transaction_date: "2026-10-04",
      account_id: "a1",
      lines: [
        { category_id: "bus", account_id: "a1", paisa: 50 },
        { category_id: "food", account_id: "a2", paisa: 400 },
        { category_id: "shop", account_id: "a3", paisa: 200 },
      ],
    });
  const accs = [
    { id: "a1", opening_paisa: 1000, is_active: true },
    { id: "a2", opening_paisa: 1000, is_active: true },
    { id: "a3", opening_paisa: 1000, is_active: true },
  ];

  it("takes each line's amount from its own account", () => {
    const b = accountBalances(accs, expandByAccount([split()]));
    assert.deepEqual([b.get("a1"), b.get("a2"), b.get("a3")], [950, 600, 800]);
  });
  it("merges lines on the same account and keeps the total", () => {
    const t = tx({ type: "expense", paisa: 300, transaction_date: "2026-10-04", account_id: "a1", lines: [{ category_id: "x", account_id: "a2", paisa: 100 }, { category_id: "y", account_id: "a2", paisa: 200 }] });
    const out = expandByAccount([t]);
    assert.equal(out.length, 1);
    assert.deepEqual([out[0].account_id, out[0].paisa], ["a2", 300]);
  });
  it("lines saved without an account use the transaction's account", () => {
    const t = tx({ type: "expense", paisa: 500, transaction_date: "2026-10-04", account_id: "a1", lines: [{ category_id: "x", paisa: 300 }, { category_id: "y", paisa: 200 }] });
    assert.deepEqual(expandByAccount([t]), [t]);
  });
  it("counts once, and filters category totals by account", () => {
    const out = expandByAccount([split()]);
    assert.equal(transactionCount(out, { from: "2026-10-01", to: "2026-10-31", kind: "expense" }), 1);
    assert.deepEqual(categoryTotals(out, { from: "2026-10-01", to: "2026-10-31", kind: "expense", accountId: "a2" }), [{ categoryId: "food", total: 400, count: 1 }]);
    assert.equal(categoryTotals(out, { from: "2026-10-01", to: "2026-10-31", kind: "expense" }).reduce((n, r) => n + r.total, 0), 650);
  });
});
