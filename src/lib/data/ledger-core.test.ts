import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { amountAad, encryptAmount } from "@/lib/money-crypto";
import { loadLedgerFrom } from "./ledger-core";

const key = randomBytes(32).toString("base64");
const U = "user-1";
const enc = (table: string, col: string, id: string, paisa: number) => encryptAmount(paisa, amountAad(table, col, id, U), key);

/** Just enough of the Supabase query builder: select/order are no-ops, range slices the table. */
function fake(tables: Record<string, Record<string, unknown>[]>, fail?: string, ranges: string[] = []) {
  return {
    from(name: string) {
      let counted = false;
      const q = {
        select: (_cols?: string, opts?: { count?: string }) => ((counted = opts?.count === "exact"), q),
        order: () => q,
        range: (a: number, b: number) => {
          ranges.push(`${name}:${a}-${b}`);
          return Promise.resolve(fail === name ? { data: null, count: null, error: { message: "boom" } } : { data: (tables[name] ?? []).slice(a, b + 1), count: counted ? (tables[name] ?? []).length : null, error: null });
        },
      };
      return q;
    },
  } as unknown as SupabaseClient;
}

const account = (id: string, openingPaisa: number, extra = {}) => ({
  id, user_id: U, name: id, type: "cash", is_active: true, created_at: "2026-01-01", opening_balance_enc: enc("accounts", "opening_balance_enc", id, openingPaisa), ...extra,
});
const tx = (id: string, account_id: string, type: string, paisa: number) => ({
  id, user_id: U, account_id, category_id: null, type, is_outflow: false, transaction_date: "2026-10-01", amount_enc: enc("transactions", "amount_enc", id, paisa),
});

const split = (id: string, transaction_id: string, category_id: string | null, paisa: number, extra = {}) => ({
  id, user_id: U, transaction_id, category_id, account_id: null, amount_enc: enc("transaction_splits", "amount_enc", id, paisa), ...extra,
});

describe("loadLedgerFrom", () => {
  it("computes each account balance as opening plus signed transactions, in rupees", async () => {
    const l = await loadLedgerFrom(fake({
      accounts: [account("a1", 100000), account("a2", 0)],
      transactions: [tx("t1", "a1", "income", 25050), tx("t2", "a1", "expense", 1010)],
    }), key);
    const by = Object.fromEntries(l.accounts.map((a) => [a.id, a]));
    assert.equal(by.a1.current_balance, 1240.4);
    assert.equal(by.a1.opening_balance, 1000);
    assert.equal(by.a2.current_balance, 0);
    assert.equal("opening_balance_enc" in by.a1, false);
  });
  it("reads past the 1000-row page limit", async () => {
    const many = Array.from({ length: 2500 }, (_, i) => tx(`t${i}`, "a1", "income", 1));
    const l = await loadLedgerFrom(fake({ accounts: [account("a1", 0)], transactions: many }), key);
    assert.equal(l.txs.length, 2500);
    assert.equal(l.accounts[0].current_balance, 25);
  });
  it("reads the first page with a count, then fetches the rest of the pages together, with no row twice and none missing", async () => {
    const many = Array.from({ length: 3200 }, (_, i) => tx(`t${i}`, "a1", "income", 1));
    const ranges: string[] = [];
    const l = await loadLedgerFrom(fake({ accounts: [account("a1", 0)], transactions: many }, undefined, ranges), key);
    assert.equal(l.txs.length, 3200);
    assert.equal(new Set(l.txs.map((t) => t.id)).size, 3200);
    assert.deepEqual(ranges.filter((r) => r.startsWith("transactions")), ["transactions:0-999", "transactions:1000-1999", "transactions:2000-2999", "transactions:3000-3999"]);
  });
  it("attaches decrypted split lines to their parent, ignores lines of unknown parents, and leaves balances on the parent total", async () => {
    const l = await loadLedgerFrom(fake({
      accounts: [account("a1", 1000)],
      transactions: [tx("t1", "a1", "expense", 500), tx("t2", "a1", "expense", 100)],
      transaction_splits: [split("s1", "t1", "food", 300), split("s2", "t1", null, 200), split("s3", "gone", "food", 9)],
    }), key);
    assert.deepEqual(l.txs.find((t) => t.id === "t1")?.lines, [{ category_id: "food", account_id: null, paisa: 300 }, { category_id: null, account_id: null, paisa: 200 }]);
    assert.equal(l.txs.find((t) => t.id === "t2")?.lines, undefined);
    assert.equal(l.accounts[0].current_balance, 4);
  });
  it("moves each split line's amount on its own account", async () => {
    const l = await loadLedgerFrom(fake({
      accounts: [account("a1", 1000), account("a2", 1000)],
      transactions: [tx("t1", "a1", "expense", 500)],
      transaction_splits: [split("s1", "t1", "bus", 200, { account_id: "a1" }), split("s2", "t1", "food", 300, { account_id: "a2" })],
    }), key);
    assert.deepEqual(l.accounts.map((a) => a.current_balance), [8, 7]);
    assert.equal(l.txs.filter((t) => t.id === "t1").length, 2);
  });
  it("throws when a split line is not encrypted or cannot be decrypted", async () => {
    const base = { accounts: [account("a1", 0)], transactions: [tx("t1", "a1", "expense", 5)] };
    await assert.rejects(loadLedgerFrom(fake({ ...base, transaction_splits: [split("s1", "t1", "food", 5, { amount_enc: null })] }), key), /empty/);
    await assert.rejects(loadLedgerFrom(fake({ ...base, transaction_splits: [split("s1", "t1", "food", 5, { amount_enc: enc("transaction_splits", "amount_enc", "other", 5) })] }), key));
  });
  it("throws instead of showing a wrong balance when a row cannot be decrypted, is not encrypted, or the query fails", async () => {
    const bad = { ...tx("t1", "a1", "income", 5), amount_enc: enc("transactions", "amount_enc", "other-row", 5) };
    await assert.rejects(loadLedgerFrom(fake({ accounts: [account("a1", 0)], transactions: [bad] }), key));
    await assert.rejects(loadLedgerFrom(fake({ accounts: [account("a1", 0)], transactions: [{ ...tx("t1", "a1", "income", 5), amount_enc: null }] }), key), /empty/);
    await assert.rejects(loadLedgerFrom(fake({ accounts: [account("a1", 0, { opening_balance_enc: null })], transactions: [] }), key), /empty/);
    await assert.rejects(loadLedgerFrom(fake({ accounts: [], transactions: [] }, "transactions"), key), /boom/);
  });
});
