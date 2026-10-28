import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseEnv } from "./env";

const base = { NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abcdefghij" };

describe("env", () => {
  it("applies defaults and treats blank values as unset", () => {
    const e = parseEnv({ ...base, ANTHROPIC_API_KEY: "", ANTHROPIC_MODEL: "", NEXT_PUBLIC_SITE_URL: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "" });
    assert.equal(e.ANTHROPIC_API_KEY, undefined);
    assert.equal(e.ANTHROPIC_MODEL, "claude-opus-5-5");
    assert.equal(e.NEXT_PUBLIC_SITE_URL, "http://localhost:3000");
    assert.equal(e.UPSTASH_REDIS_REST_URL, undefined);
  });
  it("validates the optional contact email", () => {
    assert.equal(parseEnv({ ...base, CONTACT_EMAIL: "" }).CONTACT_EMAIL, undefined);
    assert.equal(parseEnv({ ...base, CONTACT_EMAIL: "help@hisabai.app" }).CONTACT_EMAIL, "help@hisabai.app");
    assert.throws(() => parseEnv({ ...base, CONTACT_EMAIL: "not an email" }), /CONTACT_EMAIL/);
  });
  it("requires the Supabase settings", () => {
    assert.throws(() => parseEnv({}), /NEXT_PUBLIC_SUPABASE_URL/);
    assert.throws(() => parseEnv({ ...base, NEXT_PUBLIC_SUPABASE_URL: "not a url" }), /NEXT_PUBLIC_SUPABASE_URL/);
  });
  it("half-configured pairs fail loudly", () => {
    assert.throws(() => parseEnv({ ...base, UPSTASH_REDIS_REST_URL: "https://x.upstash.io" }), /UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN/);
    assert.throws(() => parseEnv({ ...base, TURNSTILE_SECRET_KEY: "secret-secret" }), /TURNSTILE/);
    assert.doesNotThrow(() => parseEnv({ ...base, UPSTASH_REDIS_REST_URL: "https://x.upstash.io", UPSTASH_REDIS_REST_TOKEN: "token-token-token" }));
  });
  it("error messages never contain the secret values", () => {
    try {
      parseEnv({ ...base, ANTHROPIC_API_KEY: "short", UPSTASH_REDIS_REST_TOKEN: "SUPER-SECRET-TOKEN-VALUE" });
      assert.fail("should have thrown");
    } catch (e) {
      assert.doesNotMatch(String((e as Error).message), /SUPER-SECRET-TOKEN-VALUE|short/);
    }
  });
});
