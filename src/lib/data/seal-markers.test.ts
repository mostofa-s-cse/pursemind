import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { amountAad, decryptAmount } from "@/lib/money-crypto";
import { sealMarkers } from "./seal-markers";

const key = randomBytes(32).toString("base64");
const U = "user-1";

function fake(tables: Record<string, Record<string, unknown>[]>, rpcFails = false) {
  const rpcCalls: { table: string; rows: { id: string; enc: string; enc2?: string }[] }[] = [];
  const client = {
    from(table: string) {
      let col = "";
      const q: Record<string, unknown> = {
        select: () => q,
        like: (c: string) => ((col = c), q),
        order: () => q,
        range: (a: number, b: number) =>
          Promise.resolve({ data: (tables[table] ?? []).filter((r) => String(r[col]).startsWith("plain:")).slice(a, b + 1), error: null }),
      };
      return q;
    },
    rpc: (_name: string, args: { p_table: string; p_rows: { id: string; enc: string; enc2?: string }[] }) => {
      rpcCalls.push({ table: args.p_table, rows: args.p_rows });
      return Promise.resolve(rpcFails ? { data: null, error: { message: "denied" } } : { data: args.p_rows.length, error: null });
    },
  } as unknown as SupabaseClient;
  return { client, rpcCalls };
}

describe("sealMarkers", () => {
  it("seals every marker in the four tables with ciphertext bound to the row", async () => {
    const { client, rpcCalls } = fake({
      transactions: [{ id: "t1", user_id: U, amount_enc: "plain:1234" }],
      accounts: [{ id: "a1", user_id: U, opening_balance_enc: "plain:-500" }],
      transfers: [{ id: "f1", user_id: U, amount_enc: "plain:5000", fee_enc: "plain:125" }],
      recurring_transactions: [{ id: "r1", user_id: U, amount_enc: "plain:99900" }],
    });
    const n = await sealMarkers(client, key);
    assert.equal(n, 4);
    const by = Object.fromEntries(rpcCalls.map((c) => [c.table, c.rows[0]]));
    assert.equal(decryptAmount(by.transactions.enc, amountAad("transactions", "amount_enc", "t1", U), key), 1234);
    assert.equal(decryptAmount(by.accounts.enc, amountAad("accounts", "opening_balance_enc", "a1", U), key), -500);
    assert.equal(decryptAmount(by.transfers.enc, amountAad("transfers", "amount_enc", "f1", U), key), 5000);
    assert.equal(decryptAmount(by.transfers.enc2!, amountAad("transfers", "fee_enc", "f1", U), key), 125);
    assert.equal(decryptAmount(by.recurring_transactions.enc, amountAad("recurring_transactions", "amount_enc", "r1", U), key), 99900);
  });
  it("batches large tables and does nothing when there are no markers", async () => {
    const many = Array.from({ length: 2300 }, (_, i) => ({ id: `t${i}`, user_id: U, amount_enc: "plain:1" }));
    const { client, rpcCalls } = fake({ transactions: many });
    assert.equal(await sealMarkers(client, key), 2300);
    assert.deepEqual(rpcCalls.map((c) => c.rows.length), [1000, 1000, 300]);
    const none = fake({});
    assert.equal(await sealMarkers(none.client, key), 0);
    assert.equal(none.rpcCalls.length, 0);
  });
  it("refuses a malformed marker and reports a failed seal", async () => {
    await assert.rejects(sealMarkers(fake({ transactions: [{ id: "t1", user_id: U, amount_enc: "plain:12.5" }] }).client, key), /marker/);
    await assert.rejects(sealMarkers(fake({ transactions: [{ id: "t1", user_id: U, amount_enc: "plain:1" }] }, true).client, key), /denied/);
  });
});
