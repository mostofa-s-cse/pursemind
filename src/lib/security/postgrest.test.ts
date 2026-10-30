import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { searchTerm } from "./postgrest";

describe("searchTerm", () => {
  it("keeps ordinary searches, including Bangla", () => {
    assert.equal(searchTerm("  Karwan   Bazar "), "Karwan Bazar");
    assert.equal(searchTerm("বাজার খরচ"), "বাজার খরচ");
    assert.equal(searchTerm("Rahim's loan #2"), "Rahim's loan #2");
  });

  it("strips anything that could change a PostgREST filter or a LIKE pattern", () => {
    const attacks = [
      "x%,user_id.neq.00000000-0000-0000-0000-000000000000",
      "a),or(id.gt.0",
      "foo,notes.ilike.*",
      "' OR 1=1 --",
      "x\"; drop table transactions; --",
      "%_%",
      "description.eq.x:or",
    ];
    for (const a of attacks) {
      const out = searchTerm(a);
      assert.doesNotMatch(out, /[,.():"*%_;]/, `${a} -> ${out}`);
    }
  });

  it("caps the length", () => {
    assert.equal(searchTerm("a".repeat(500)).length, 100);
  });
});
