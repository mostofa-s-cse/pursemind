import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { aiKeySchema, saveSettingSchema } from "./settings-schemas";

const save = (key: string, value: unknown, password = "p") => saveSettingSchema.safeParse({ key, value, password });

describe("settings form schemas", () => {
  it("rejects unknown keys and a missing password", () => {
    assert.equal(save("nope", {}).success, false);
    assert.equal(save("features", { ai: true }, "").success, false);
  });

  it("sign-up policy turns the text area into a clean list", () => {
    const r = save("signup_policy", { mode: "domains", domains: " Acme.com,\nfoo.org  acme.com " });
    assert.equal(r.success, true);
    assert.deepEqual(r.data?.value, { mode: "domains", domains: ["acme.com", "foo.org"] });
  });

  it("domains mode needs at least one domain; other modes may be empty", () => {
    assert.equal(save("signup_policy", { mode: "domains", domains: "  " }).success, false);
    assert.equal(save("signup_policy", { mode: "closed", domains: "" }).success, true);
    assert.equal(save("signup_policy", { mode: "sometimes", domains: "" }).success, false);
  });

  it("names the bad domain and caps the list", () => {
    const r = save("signup_policy", { mode: "open", domains: "good.com not_a_domain" });
    assert.equal(r.success, false);
    assert.match(r.error?.issues[0].message ?? "", /not_a_domain/);
    const many = Array.from({ length: 101 }, (_, i) => `d${i}.com`).join("\n");
    assert.equal(save("signup_policy", { mode: "open", domains: many }).success, false);
  });

  it("blocklist checks emails and domains separately", () => {
    const ok = save("blocklist", { emails: "Bad@Spam.com\nworse@spam.com", domains: "spam.io" });
    assert.deepEqual(ok.data?.value, { emails: ["bad@spam.com", "worse@spam.com"], domains: ["spam.io"] });
    assert.equal(save("blocklist", { emails: "not-an-email", domains: "" }).success, false);
    assert.equal(save("blocklist", { emails: "", domains: "a@b.com" }).success, false);
    assert.deepEqual(save("blocklist", { emails: "", domains: "" }).data?.value, { emails: [], domains: [] });
  });

  it("AI limits: blank means unset, numbers are bounded, model id is checked", () => {
    const r = save("ai_limits", { model: " ", insights_per_hour: "", chat_per_hour: "30", receipt_per_hour: " 5 " });
    assert.deepEqual(r.data?.value, { chat_per_hour: 30, receipt_per_hour: 5 });
    assert.deepEqual(save("ai_limits", { model: "claude-opus-5-5", insights_per_hour: "", chat_per_hour: "", receipt_per_hour: "" }).data?.value, { model: "claude-opus-5-5" });
    for (const bad of ["0", "501", "1.5", "abc", "-3"]) {
      assert.equal(save("ai_limits", { model: "", insights_per_hour: bad, chat_per_hour: "", receipt_per_hour: "" }).success, false, bad);
    }
    assert.equal(save("ai_limits", { model: "no spaces allowed", insights_per_hour: "", chat_per_hour: "", receipt_per_hour: "" }).success, false);
  });

  it("maintenance and announcement limit text length", () => {
    assert.equal(save("maintenance", { enabled: true, message_en: "x".repeat(301), message_bn: "" }).success, false);
    assert.equal(save("announcement", { enabled: true, level: "danger", text_en: "hi", text_bn: "" }).success, false);
    assert.deepEqual(save("announcement", { enabled: true, level: "info", text_en: "  hi ", text_bn: "" }).data?.value, { enabled: true, level: "info", text_en: "hi", text_bn: "" });
  });

  it("features are plain switches", () => {
    assert.deepEqual(save("features", { ai: false, export: true, restore: true, receipt_scan: false }).data?.value, { ai: false, export: true, restore: true, receipt_scan: false });
  });

  it("rate limits: blank keeps the default, numbers stay inside each field's bounds", () => {
    const blank = { write_per_min: "", global_per_min: "", export_per_hour: "", restore_per_hour: "" };
    assert.deepEqual(save("rate_limits", blank).data?.value, {});
    assert.deepEqual(save("rate_limits", { ...blank, write_per_min: " 200 ", export_per_hour: "5" }).data?.value, { write_per_min: 200, export_per_hour: 5 });
    for (const [field, bad] of [["write_per_min", "9"], ["write_per_min", "601"], ["global_per_min", "59"], ["export_per_hour", "0"], ["restore_per_hour", "51"], ["export_per_hour", "1.5"], ["export_per_hour", "abc"]]) {
      assert.equal(save("rate_limits", { ...blank, [field]: bad }).success, false, `${field}=${bad}`);
    }
  });

  it("site defaults: 'auto' leaves the language out, and only known languages and themes pass", () => {
    const auto = save("defaults", { language: "auto", theme: "dark" });
    assert.deepEqual(auto.success && auto.data.value, { theme: "dark" });
    const bn = save("defaults", { language: "bn", theme: "light" });
    assert.deepEqual(bn.success && bn.data.value, { language: "bn", theme: "light" });
    assert.equal(save("defaults", { language: "fr", theme: "light" }).success, false);
    assert.equal(save("defaults", { language: "en", theme: "neon" }).success, false);
  });

  it("deletion grace period is 15 or 30 days, given as a number or a string", () => {
    const thirty = save("deletion", { grace_days: "30" });
    assert.deepEqual(thirty.success && thirty.data.value, { grace_days: 30 });
    assert.equal(save("deletion", { grace_days: 15 }).success, true);
    for (const bad of [7, "7", "", "abc", 0, 365]) assert.equal(save("deletion", { grace_days: bad }).success, false, String(bad));
  });

  it("AI key: trims, and refuses spaces, quotes and short junk", () => {
    const ok = aiKeySchema.safeParse({ key: "  sk-ant-api03-abcdefghijklmnop  ", password: "p" });
    assert.equal(ok.success && ok.data.key, "sk-ant-api03-abcdefghijklmnop");
    for (const bad of ["short", "sk-ant api03 abcdefghijklmnop", '"sk-ant-api03-abcdefghijklmnop"', ""]) assert.equal(aiKeySchema.safeParse({ key: bad, password: "p" }).success, false, bad);
    assert.equal(aiKeySchema.safeParse({ key: "sk-ant-api03-abcdefghijklmnop", password: "" }).success, false);
  });
});
