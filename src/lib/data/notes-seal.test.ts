import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { decryptNoteText, encryptNoteText, notesAad, NoteDecryptError } from "@/lib/notes-crypto";
import { assertNoteKey, isNoteMarker, markerOf, sealNoteRows, textOfMarker } from "./notes-seal";

const key = randomBytes(32).toString("base64");
const other = randomBytes(32).toString("base64");

describe("note markers", () => {
  it("round-trips Bangla, emoji, newlines and an empty string without padding or url-unsafe characters", () => {
    for (const text of ["হ্যালো 👋", "line1\nline2", "", '{"type":"doc","content":[]}']) {
      const m = markerOf(text);
      assert.ok(isNoteMarker(m));
      assert.match(m, /^plain:[A-Za-z0-9_-]*$/);
      assert.equal(textOfMarker(m), text);
    }
  });
  it("is not a marker when it is real ciphertext, and readers refuse a marker", () => {
    const blob = encryptNoteText("x", notesAad("title_enc", "n", "u"), key);
    assert.equal(isNoteMarker(blob), false);
    assert.throws(() => decryptNoteText(markerOf("secret"), notesAad("title_enc", "n", "u"), key), NoteDecryptError);
  });
  it("refuses to decode something that is not a marker", () => {
    assert.throws(() => textOfMarker("v1.a.b.c"));
  });
});

describe("sealNoteRows", () => {
  const row = (id: string, title: string, body: string) => ({ id, user_id: "u1", title_enc: markerOf(title), body_enc: markerOf(body) });
  it("turns markers into ciphertext bound to the row, so the notes read back", () => {
    const [sealed] = sealNoteRows([row("n1", "হ্যালো", '{"type":"doc","content":[]}')], key);
    assert.equal(sealed.id, "n1");
    assert.equal(decryptNoteText(sealed.title_enc, notesAad("title_enc", "n1", "u1"), key), "হ্যালো");
    assert.equal(decryptNoteText(sealed.body_enc, notesAad("body_enc", "n1", "u1"), key), '{"type":"doc","content":[]}');
    assert.ok(!sealed.title_enc.includes("plain:"));
  });
  it("keeps a column that is already ciphertext and seals only the marker next to it", () => {
    const real = encryptNoteText("kept", notesAad("title_enc", "n2", "u1"), key);
    const [sealed] = sealNoteRows([{ id: "n2", user_id: "u1", title_enc: real, body_enc: markerOf("body") }], key);
    assert.equal(sealed.title_enc, real);
    assert.equal(decryptNoteText(sealed.body_enc, notesAad("body_enc", "n2", "u1"), key), "body");
  });
});

describe("assertNoteKey", () => {
  const sealed = { id: "n3", user_id: "u1", title_enc: encryptNoteText("t", notesAad("title_enc", "n3", "u1"), key), body_enc: "x" };
  it("passes when there is nothing sealed to compare with, or the key opens it", () => {
    assert.doesNotThrow(() => assertNoteKey(undefined, key));
    assert.doesNotThrow(() => assertNoteKey(sealed, key));
  });
  it("throws before anything is written when the key does not open an already sealed note", () => {
    assert.throws(() => assertNoteKey(sealed, other), /does not open/);
  });
});
