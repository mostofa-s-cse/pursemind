import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_SKIN, parseSkin, SKINS } from "./skin";

test("parseSkin keeps every known skin", () => {
  for (const s of SKINS) assert.equal(parseSkin(s), s);
});

test("parseSkin falls back to the default for anything else", () => {
  for (const v of [undefined, null, "", "Bazaar", "dark", "bazaar ", "__proto__", "constructor"]) {
    assert.equal(parseSkin(v), DEFAULT_SKIN);
  }
});

test("the default skin is the original look", () => {
  assert.equal(DEFAULT_SKIN, "lite");
});
