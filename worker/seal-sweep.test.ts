import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sweepSeal } from "./seal-sweep";

const admin = (users: string[], error: { message: string } | null = null) =>
  ({ rpc: async () => ({ data: error ? null : users, error }) }) as unknown as SupabaseClient;
const pool = (log: string[]) => ({
  acquire: async (userId: string) => (log.push(`acquire:${userId}`), { session: { client: { id: `c-${userId}` } }, release: () => log.push(`release:${userId}`) }),
});

describe("sweepSeal", () => {
  it("seals every user that still has markers, as that user, and releases each session", async () => {
    const log: string[] = [];
    const sealedFor: string[] = [];
    const n = await sweepSeal(admin(["u1", "u2"]), pool(log) as never, "key", async (c, key) => (sealedFor.push(`${(c as unknown as { id: string }).id}:${key}`), 3));
    assert.equal(n, 6);
    assert.deepEqual(sealedFor, ["c-u1:key", "c-u2:key"]);
    assert.deepEqual(log, ["acquire:u1", "release:u1", "acquire:u2", "release:u2"]);
  });
  it("keeps going when one user fails and always releases", async () => {
    const log: string[] = [];
    let call = 0;
    const n = await sweepSeal(admin(["u1", "u2"]), pool(log) as never, "key", async () => {
      if (++call === 1) throw new Error("wrong key");
      return 2;
    });
    assert.equal(n, 2);
    assert.ok(log.includes("release:u1"));
  });
  it("throws when the list cannot be read", async () => {
    await assert.rejects(sweepSeal(admin([], { message: "no access" }), pool([]) as never, "key", async () => 0), /no access/);
  });
});
