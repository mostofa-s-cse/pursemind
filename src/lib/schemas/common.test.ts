import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { booleanSchema, idSchema, isoDateSchema, localeSchema, monthSchema, monthStartSchema, nullableIdSchema, receiptPathSchema, safePathSchema } from "./common";

const UUID = "123e4567-e89b-42d3-a456-426614174000";

describe("common schemas", () => {
  it("idSchema accepts uuids only", () => {
    assert.equal(idSchema.safeParse(UUID).success, true);
    for (const bad of ["", "abc", "1; drop table", UUID + "x", 5, null, undefined]) assert.equal(idSchema.safeParse(bad).success, false, String(bad));
  });

  it("nullableIdSchema normalises undefined to null and still rejects junk", () => {
    assert.equal(nullableIdSchema.parse(undefined), null);
    assert.equal(nullableIdSchema.parse(null), null);
    assert.equal(nullableIdSchema.parse(UUID), UUID);
    assert.equal(nullableIdSchema.safeParse("nope").success, false);
  });

  it("isoDateSchema rejects impossible dates, not just bad shapes", () => {
    for (const ok of ["2026-10-28", "2024-02-29", "2026-12-31"]) assert.equal(isoDateSchema.safeParse(ok).success, true, ok);
    for (const bad of ["2026-02-30", "2026-13-01", "2026-00-10", "2025-02-29", "28-10-2026", "2026-10-28T00:00:00Z", " 2026-10-28", ""]) {
      assert.equal(isoDateSchema.safeParse(bad).success, false, bad);
    }
  });

  it("month schemas", () => {
    assert.equal(monthSchema.safeParse("2026-10").success, true);
    assert.equal(monthSchema.safeParse("2026-13").success, false);
    assert.equal(monthStartSchema.safeParse("2026-10-01").success, true);
    assert.equal(monthStartSchema.safeParse("2026-10-02").success, false);
  });

  it("safePathSchema blocks open redirects and control characters", () => {
    for (const ok of ["/dashboard", "/transactions?type=expense", "/a/b/c"]) assert.equal(safePathSchema.safeParse(ok).success, true, ok);
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "javascript:alert(1)", "dashboard", "/ok\nSet-Cookie: x", "/" + "a".repeat(400)]) {
      assert.equal(safePathSchema.safeParse(bad).success, false, JSON.stringify(bad));
    }
  });

  it("receiptPathSchema requires <uuid>/<uuid>.<ext>", () => {
    assert.equal(receiptPathSchema.safeParse(`${UUID}/${UUID}.png`).success, true);
    for (const bad of ["../../etc/passwd", `${UUID}/../x.png`, `${UUID}/${UUID}`, `${UUID}/${UUID}.php.exe`, "x/y.png"]) assert.equal(receiptPathSchema.safeParse(bad).success, false, bad);
  });

  it("locale and boolean", () => {
    assert.equal(localeSchema.catch("en").parse("bn"), "bn");
    assert.equal(localeSchema.catch("en").parse("fr"), "en");
    assert.equal(localeSchema.catch("en").parse(undefined), "en");
    assert.equal(booleanSchema.safeParse("true").success, false);
  });
});
