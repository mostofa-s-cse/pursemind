import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { notesSearchSchema } from "@/lib/schemas/search";
import { parseSearch } from "@/lib/schemas/search";
import { folderSchema, noteCreateSchema, noteSaveSchema } from "./schemas";

const id = "4e200000-0000-4000-8000-000000000001";
const doc = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "hi" }] }] };

describe("noteSaveSchema", () => {
  it("accepts an empty title and an empty document", () => {
    assert.equal(noteSaveSchema.safeParse({ id, version: 1, title: "", body: { type: "doc", content: [] } }).success, true);
  });
  it("rejects a 201-character title and accepts 200", () => {
    assert.equal(noteSaveSchema.safeParse({ id, version: 1, title: "x".repeat(201), body: doc }).success, false);
    assert.equal(noteSaveSchema.safeParse({ id, version: 1, title: "x".repeat(200), body: doc }).success, true);
  });
  it("rejects a body whose serialized size is over 200000 characters", () => {
    const big = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "x".repeat(200_001) }] }] };
    const r = noteSaveSchema.safeParse({ id, version: 1, title: "", body: big });
    assert.equal(r.success, false);
    assert.equal(r.error?.issues[0]?.message, "validation.noteTooLong");
  });
  it("rejects version 0, a non-integer version, a bad id and a body that is not a document", () => {
    assert.equal(noteSaveSchema.safeParse({ id, version: 0, title: "", body: doc }).success, false);
    assert.equal(noteSaveSchema.safeParse({ id, version: 1.5, title: "", body: doc }).success, false);
    assert.equal(noteSaveSchema.safeParse({ id: "x", version: 1, title: "", body: doc }).success, false);
    assert.equal(noteSaveSchema.safeParse({ id, version: 1, title: "", body: "text" }).success, false);
    assert.equal(noteSaveSchema.safeParse({ id, version: 1, title: "", body: { type: "paragraph" } }).success, false);
  });
});

describe("noteSaveSchema keeps the document intact", () => {
  it("keeps node attrs such as a ticked checkbox and a heading level", () => {
    const body = { type: "doc", content: [{ type: "heading", attrs: { level: 2 }, content: [] }, { type: "taskList", content: [{ type: "taskItem", attrs: { checked: true }, content: [] }] }] };
    const r = noteSaveSchema.parse({ id, version: 1, title: "", body });
    assert.deepEqual(r.body, body);
  });
});

describe("noteCreateSchema", () => {
  it("takes a folder id or null", () => {
    assert.equal(noteCreateSchema.safeParse({ folderId: null }).success, true);
    assert.equal(noteCreateSchema.safeParse({ folderId: id }).success, true);
    assert.equal(noteCreateSchema.safeParse({ folderId: "nope" }).success, false);
  });
});

describe("folderSchema", () => {
  it("trims and needs 1 to 60 characters", () => {
    assert.equal(folderSchema.safeParse({ name: "  " }).success, false);
    assert.equal(folderSchema.parse({ name: "  Ideas " }).name, "Ideas");
    assert.equal(folderSchema.safeParse({ name: "x".repeat(61) }).success, false);
  });
});

describe("notesSearchSchema", () => {
  it("ignores malformed values one by one", () => {
    const r = parseSearch(notesSearchSchema, { folder: "junk", note: id, q: "x".repeat(101), view: "other" });
    assert.deepEqual(r, { folder: undefined, note: id, q: undefined, view: undefined });
  });
  it("keeps valid values", () => {
    const r = parseSearch(notesSearchSchema, { folder: "none", q: " bazar ", view: "trash" });
    assert.equal(r.folder, "none");
    assert.equal(r.q, "bazar");
    assert.equal(r.view, "trash");
  });
});
