import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aiLimitsSchema, rateLimitsSchema, bannerFor, DEFAULT_SETTINGS, isDomain, isEmailAddress, isMaintenanceExempt, parseList, parsePublicSettings } from "./schema";

describe("settings", () => {
  it("defaults when nothing is stored", () => {
    assert.deepEqual(parsePublicSettings(undefined), DEFAULT_SETTINGS);
    assert.deepEqual(parsePublicSettings(null), DEFAULT_SETTINGS);
    assert.deepEqual(parsePublicSettings({}), DEFAULT_SETTINGS);
    assert.equal(DEFAULT_SETTINGS.features.ai && DEFAULT_SETTINGS.features.export && DEFAULT_SETTINGS.features.restore && DEFAULT_SETTINGS.features.receipt_scan, true);
    assert.equal(DEFAULT_SETTINGS.maintenance.enabled, false);
    assert.equal(DEFAULT_SETTINGS.signup_mode, "open");
  });
  it("a malformed value falls back to its own default and leaves the rest alone", () => {
    const s = parsePublicSettings({ signup_mode: "weird", features: { ai: "no" }, maintenance: { enabled: true, message_en: "back soon" }, announcement: 5 });
    assert.equal(s.signup_mode, "open");
    assert.equal(s.features.ai, true);
    assert.equal(s.maintenance.enabled, true);
    assert.equal(s.maintenance.message_en, "back soon");
    assert.equal(s.announcement.enabled, false);
  });
  it("partial features keep the unspecified ones on", () => {
    const s = parsePublicSettings({ features: { ai: false } });
    assert.equal(s.features.ai, false);
    assert.equal(s.features.export, true);
  });
  it("banner: maintenance outranks announcements, locale falls back to the other language", () => {
    const base = parsePublicSettings({ announcement: { enabled: true, level: "info", text_en: "New feature", text_bn: "" } });
    assert.deepEqual(bannerFor(base, "bn"), { level: "info", kind: "announcement", text: "New feature" });
    const both = parsePublicSettings({ maintenance: { enabled: true, message_en: "Down", message_bn: "বন্ধ" }, announcement: { enabled: true, text_en: "x" } });
    assert.equal(bannerFor(both, "bn")?.text, "বন্ধ");
    assert.equal(bannerFor(both, "en")?.kind, "maintenance");
    assert.equal(bannerFor(parsePublicSettings({ maintenance: { enabled: true } }), "en")?.kind, "maintenance");
    assert.equal(bannerFor(DEFAULT_SETTINGS, "en"), null);
    assert.equal(bannerFor(parsePublicSettings({ announcement: { enabled: true } }), "en"), null);
  });
  it("AI limits accept a model id and bounded caps only", () => {
    assert.equal(aiLimitsSchema.safeParse({ model: "gemini-3.1-flash-lite", chat_per_hour: 40 }).success, true);
    assert.equal(aiLimitsSchema.safeParse({ model: "bad model!" }).success, false);
    assert.equal(aiLimitsSchema.safeParse({ chat_per_hour: 0 }).success, false);
    assert.equal(aiLimitsSchema.safeParse({ chat_per_hour: 100000 }).success, false);
    assert.equal(aiLimitsSchema.safeParse({ chat_per_hour: 1.5 }).success, false);
  });
  it("lists are split, lowercased and de-duplicated", () => {
    assert.deepEqual(parseList("A.com, b.com\nA.COM;  c.org"), ["a.com", "b.com", "c.org"]);
    assert.deepEqual(parseList("  \n "), []);
  });
  it("domain and email checks", () => {
    for (const ok of ["corp.test", "sub.corp.co.uk", "a-b.com"]) assert.equal(isDomain(ok), true, ok);
    for (const bad of ["corp", "-a.com", "a..com", "a.c", "http://a.com", "a.com/x", "a b.com"]) assert.equal(isDomain(bad), false, bad);
    assert.equal(isEmailAddress("a@b.co"), true);
    for (const bad of ["a@b", "@b.co", "a@@b.co", "a b@b.co"]) assert.equal(isEmailAddress(bad), false, bad);
  });
  it("maintenance keeps sign-in, auth links, health and admin reachable", () => {
    for (const p of ["/login", "/auth/callback", "/api/health", "/admin", "/admin/users/x", "/signup"]) assert.equal(isMaintenanceExempt(p), true, p);
    for (const p of ["/transactions", "/api/export", "/dashboard", "/administrator", "/loginx"]) assert.equal(isMaintenanceExempt(p), false, p);
  });
  it("rate limits default to nothing set; a bad stored value falls back to the built-in limits", () => {
    assert.deepEqual(DEFAULT_SETTINGS.rate_limits, {});
    assert.deepEqual(parsePublicSettings({ rate_limits: { write_per_min: 200 } }).rate_limits, { write_per_min: 200 });
    assert.deepEqual(parsePublicSettings({ rate_limits: { write_per_min: 0 } }).rate_limits, {});
    assert.equal(rateLimitsSchema.safeParse({ auth: 1000 }).success && "auth" in (rateLimitsSchema.parse({ auth: 1000 }) as object), false, "unknown tiers are dropped");
  });
});
