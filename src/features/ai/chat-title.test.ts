import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CHAT_TITLE_MAX, titleFrom } from "./chat-title";

describe("titleFrom", () => {
  it("keeps a short question as it is, on one line", () => assert.equal(titleFrom("  এই মাসে\n খরচ কত?  "), "এই মাসে খরচ কত?"));
  it("cuts a long one at a word and adds an ellipsis", () => {
    const t = titleFrom("How much did I spend on groceries and transport in the last three months compared with before?");
    assert.ok(t.endsWith("…") && t.length <= CHAT_TITLE_MAX + 1);
    assert.equal(t.includes("compared with before"), false);
  });
  it("never returns an empty title", () => assert.equal(titleFrom("   "), "…"));
});
