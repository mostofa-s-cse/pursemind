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
          return Promise.resolve(fail === name ? { data: null, count: null, error: { message: "boom" } } : { data: tables[name].slice(a, b + 1), count: counted ? tables[name].length : null, error: null });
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
  it("throws instead of showing a wrong balance when a row cannot be decrypted, is not encrypted, or the query fails", async () => {
    const bad = { ...tx("t1", "a1", "income", 5), amount_enc: enc("transactions", "amount_enc", "other-row", 5) };
    await assert.rejects(loadLedgerFrom(fake({ accounts: [account("a1", 0)], transactions: [bad] }), key));
    await assert.rejects(loadLedgerFrom(fake({ accounts: [account("a1", 0)], transactions: [{ ...tx("t1", "a1", "income", 5), amount_enc: null }] }), key), /empty/);
    await assert.rejects(loadLedgerFrom(fake({ accounts: [account("a1", 0, { opening_balance_enc: null })], transactions: [] }), key), /empty/);
    await assert.rejects(loadLedgerFrom(fake({ accounts: [], transactions: [] }, "transactions"), key), /boom/);
  });
});
