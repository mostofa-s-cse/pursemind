import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sweepRecurring } from "./recurring-sweep";

const admin = (users: string[], error: { message: string } | null = null) =>
  ({ rpc: async (name: string, args: unknown) => ({ data: error ? null : users, error, name, args }) }) as unknown as SupabaseClient;

const pool = (log: string[]) => ({
  acquire: async (userId: string) => {
    log.push(`acquire:${userId}`);
    return { session: { client: { id: `client-${userId}` }, user: { id: userId } }, release: () => log.push(`release:${userId}`) };
  },
});

describe("sweepRecurring", () => {
  it("runs each due user as that user and releases the session", async () => {
    const log: string[] = [];
    const ran: string[] = [];
    const n = await sweepRecurring(admin(["u1", "u2"]), pool(log) as never, "2026-10-28", "key", async (_c, userId, today) => (ran.push(`${userId}@${today}`), 2));
    assert.equal(n, 4);
    assert.deepEqual(ran, ["u1@2026-10-28", "u2@2026-10-28"]);
    assert.deepEqual(log, ["acquire:u1", "release:u1", "acquire:u2", "release:u2"]);
  });
  it("keeps going when one user fails, and still releases their session", async () => {
    const log: string[] = [];
    const n = await sweepRecurring(admin(["u1", "u2"]), pool(log) as never, "2026-10-28", "key", async (_c, userId) => {
      if (userId === "u1") throw new Error("bad ciphertext");
      return 1;
    });
    assert.equal(n, 1);
    assert.ok(log.includes("release:u1"));
  });
  it("throws when the list of due users cannot be read", async () => {
    await assert.rejects(sweepRecurring(admin([], { message: "no access" }), pool([]) as never, "2026-10-28", "key", async () => 0), /no access/);
  });
});
