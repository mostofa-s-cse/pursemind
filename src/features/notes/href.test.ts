import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { notesHref } from "./href";

describe("notesHref", () => {
  it("is /notes with no params", () => {
    assert.equal(notesHref({}), "/notes");
  });
  it("keeps only the params that are set and encodes the query", () => {
    assert.equal(notesHref({ folder: "f1", note: "n1", q: "ডাল চাল", view: "trash" }), "/notes?folder=f1&note=n1&q=%E0%A6%A1%E0%A6%BE%E0%A6%B2+%E0%A6%9A%E0%A6%BE%E0%A6%B2&view=trash");
    assert.equal(notesHref({ folder: undefined, q: "" }), "/notes");
  });
});
