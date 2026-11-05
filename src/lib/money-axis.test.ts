import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { formatAxis } from "./money";

describe("formatAxis", () => {
  it("is compact in English and plain grouped digits in Bangla, with no currency sign", () => {
    assert.equal(formatAxis(0, "en"), "0");
    assert.equal(formatAxis(680000, "en"), "680K");
    assert.equal(formatAxis(1500, "en"), "1.5K");
    assert.equal(formatAxis(680000, "bn"), "৬,৮০,০০০");
    assert.equal(formatAxis(0, "bn"), "০");
    assert.equal(/৳|BDT|Tk/.test(formatAxis(5000, "bn") + formatAxis(5000, "en")), false);
  });
});
