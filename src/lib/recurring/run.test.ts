import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { amountAad, decryptAmount, encryptAmount } from "@/lib/money-crypto";
import { runRecurringForUser } from "./run";

const key = randomBytes(32).toString("base64");
const U = "user-1";

type Call = { table: string; op: string; payload?: unknown; opts?: unknown; match?: Record<string, unknown> };
function fake(rules: Record<string, unknown>[]) {
  const calls: Call[] = [];
  const client = {
    from(table: string) {
      const filters: Record<string, unknown> = {};
      const q: Record<string, unknown> = {
        select: () => q,
        eq: (c: string, v: unknown) => ((filters[c] = v), q),
        lte: (c: string, v: unknown) => ((filters[`${c}<=`] = v), q),
        then: (res: (v: unknown) => unknown) => res({ data: rules.filter((r) => r.is_active && (r.next_run_date as string) <= (filters["next_run_date<="] as string)), error: null }),
        upsert: (payload: unknown, opts: unknown) => (calls.push({ table, op: "upsert", payload, opts }), Promise.resolve({ error: null })),
        update: (payload: unknown) => ({ eq: (c: string, v: unknown) => (calls.push({ table, op: "update", payload, match: { [c]: v } }), Promise.resolve({ error: null })) }),
      };
      return q;
    },
  } as unknown as SupabaseClient;
  return { client, calls };
}

const rule = (o = {}) => ({
  id: "r1", user_id: U, account_id: "a1", category_id: "c1", type: "expense", description: "rent", frequency: "monthly", interval_count: 1,
  next_run_date: "2026-08-15", end_date: null, is_active: true, amount: null,
  amount_enc: encryptAmount(100000, amountAad("recurring_transactions", "amount_enc", "r1", U), key), ...o,
});

describe("runRecurringForUser", () => {
  it("posts every missed occurrence with an encrypted amount, then moves the rule on", async () => {
    const { client, calls } = fake([rule()]);
    const n = await runRecurringForUser(client, U, "2026-10-28", key);
    assert.equal(n, 3);
    const up = calls.find((c) => c.op === "upsert")!;
    const rows = up.payload as { id: string; amount_enc: string; transaction_date: string; recurring_id: string }[];
    assert.deepEqual(rows.map((r) => r.transaction_date), ["2026-08-15", "2026-09-15", "2026-10-15"]);
    for (const r of rows) {
      assert.equal("amount" in r, false);
      assert.equal(r.recurring_id, "r1");
      assert.equal(decryptAmount(r.amount_enc, amountAad("transactions", "amount_enc", r.id, U), key), 100000);
    }
    assert.deepEqual(up.opts, { onConflict: "id", ignoreDuplicates: true });
    assert.deepEqual(calls.find((c) => c.op === "update")!.payload, { next_run_date: "2026-11-15", is_active: true });
  });
  it("does nothing when no rule is due, and gives the same ids when run again (no double posting)", async () => {
    const none = fake([rule({ next_run_date: "2026-11-15" })]);
    assert.equal(await runRecurringForUser(none.client, U, "2026-10-28", key), 0);
    assert.equal(none.calls.length, 0);
    const a = fake([rule()]);
    const b = fake([rule()]);
    await runRecurringForUser(a.client, U, "2026-10-28", key);
    await runRecurringForUser(b.client, U, "2026-10-28", key);
    const ids = (c: ReturnType<typeof fake>) => (c.calls.find((x) => x.op === "upsert")!.payload as { id: string }[]).map((r) => r.id);
    assert.deepEqual(ids(a), ids(b));
  });
  it("switches the rule off once end_date has passed", async () => {
    const { client, calls } = fake([rule({ end_date: "2026-09-20" })]);
    await runRecurringForUser(client, U, "2026-10-28", key);
    assert.deepEqual(calls.find((c) => c.op === "update")!.payload, { next_run_date: "2026-10-15", is_active: false });
  });
  it("switches off a rule whose end date passed before its next run, without posting anything", async () => {
    const { client, calls } = fake([rule({ next_run_date: "2026-10-15", end_date: "2026-10-01" })]);
    assert.equal(await runRecurringForUser(client, U, "2026-10-28", key), 0);
    assert.equal(calls.some((c) => c.op === "upsert"), false);
    assert.deepEqual(calls.find((c) => c.op === "update")!.payload, { next_run_date: "2026-10-15", is_active: false });
  });
  it("throws, and moves nothing, when the rule's amount cannot be decrypted", async () => {
    const { client, calls } = fake([rule({ amount_enc: "v1.bad.bad.bad" })]);
    await assert.rejects(runRecurringForUser(client, U, "2026-10-28", key));
    assert.equal(calls.length, 0);
  });
});
