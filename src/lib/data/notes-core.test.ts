import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesQuery, openRows, plainText, previewOf, sortNotes, titleOrFallback } from "./notes-core";

const doc = {
  type: "doc",
  content: [
    { type: "heading", content: [{ type: "text", text: "Bazar list" }] },
    {
      type: "taskList",
      content: [
        { type: "taskItem", attrs: { checked: false }, content: [{ type: "paragraph", content: [{ type: "text", text: "চাল" }] }] },
        { type: "taskItem", attrs: { checked: true }, content: [{ type: "paragraph", content: [{ type: "text", text: "ডাল" }] }] },
      ],
    },
  ],
};

describe("plainText", () => {
  it("joins text nodes of nested blocks with a space", () => {
    assert.equal(plainText(doc), "Bazar list চাল ডাল");
  });
  it("returns an empty string for junk input", () => {
    for (const junk of [null, undefined, "x", 5, {}, [], { type: "doc", content: "no" }]) assert.equal(plainText(junk), "");
  });
});

describe("previewOf", () => {
  it("returns the text as is when short", () => {
    assert.equal(previewOf(doc), "Bazar list চাল ডাল");
  });
  it("cuts at the limit with an ellipsis", () => {
    const long = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(300) }] }] };
    const p = previewOf(long);
    assert.equal(p.length, 121);
    assert.ok(p.endsWith("…"));
    assert.equal(previewOf(long, 10), "x".repeat(10) + "…");
  });
});

describe("titleOrFallback", () => {
  it("prefers the title, then the first body line, then empty", () => {
    assert.equal(titleOrFallback("My note", doc), "My note");
    assert.equal(titleOrFallback("   ", doc), "Bazar list");
    assert.equal(titleOrFallback("", { type: "doc", content: [] }), "");
    assert.equal(titleOrFallback("", null), "");
  });
});

describe("matchesQuery", () => {
  const item = { title: "Bazar", text: "চাল ডাল" };
  it("needs every term and ignores case", () => {
    assert.equal(matchesQuery(item, "bazar চাল"), true);
    assert.equal(matchesQuery(item, "BAZAR"), true);
    assert.equal(matchesQuery(item, "bazar xyz"), false);
    assert.equal(matchesQuery(item, "xyz"), false);
  });
  it("matches everything for a blank query", () => {
    assert.equal(matchesQuery(item, "   "), true);
    assert.equal(matchesQuery(item, ""), true);
  });
});

describe("sortNotes", () => {
  it("puts pinned first, then newest edit first, without mutating the input", () => {
    const items = [
      { id: "a", pinned: false, updatedAt: "2026-11-01T00:00:00Z" },
      { id: "b", pinned: true, updatedAt: "2026-10-01T00:00:00Z" },
      { id: "c", pinned: false, updatedAt: "2026-11-05T00:00:00Z" },
    ];
    assert.deepEqual(sortNotes(items).map((i) => i.id), ["b", "c", "a"]);
    assert.deepEqual(items.map((i) => i.id), ["a", "b", "c"]);
  });
});

describe("openRows", () => {
  const open = (n: number) => {
    if (n === 2) throw new Error("bad");
    return n * 10;
  };
  it("keeps the rows that open and counts the ones that do not", () => {
    assert.deepEqual(openRows([1, 2, 3], open), { opened: [10, 30], failed: 1 });
  });
  it("throws when nothing opens, so a wrong key shows the error state and not an empty list", () => {
    assert.throws(() => openRows([2, 2], open), /bad/);
  });
  it("is an empty result for no rows", () => {
    assert.deepEqual(openRows([], open), { opened: [], failed: 0 });
  });
});
