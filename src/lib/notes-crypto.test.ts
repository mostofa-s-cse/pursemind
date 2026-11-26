import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { deriveSecretsKey } from "./secrets";
import { NoteDecryptError, decryptNoteText, deriveNotesKey, encryptNoteText, notesAad } from "./notes-crypto";

const key = randomBytes(32).toString("base64");
const other = randomBytes(32).toString("base64");
const aad = notesAad("body_enc", "note-1", "user-1");

describe("notes-crypto", () => {
  it("round-trips Bangla, emoji and an empty string", () => {
    for (const text of ["হ্যালো 👋 world", "", "line1\nline2"]) {
      assert.equal(decryptNoteText(encryptNoteText(text, aad, key), aad, key), text);
    }
  });
  it("builds the AAD from column, row and owner", () => {
    assert.equal(notesAad("title_enc", "n", "u"), "note:title_enc:n:u");
  });
  it("refuses a ciphertext moved to another row, owner or column", () => {
    const blob = encryptNoteText("secret", aad, key);
    for (const wrong of [notesAad("body_enc", "note-2", "user-1"), notesAad("body_enc", "note-1", "user-2"), notesAad("title_enc", "note-1", "user-1")]) {
      assert.throws(() => decryptNoteText(blob, wrong, key), NoteDecryptError);
    }
  });
  it("refuses another key and a tampered blob", () => {
    const blob = encryptNoteText("secret", aad, key);
    assert.throws(() => decryptNoteText(blob, aad, other), NoteDecryptError);
    const parts = blob.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA");
    assert.throws(() => decryptNoteText(parts.join("."), aad, key), NoteDecryptError);
    assert.throws(() => decryptNoteText("not a blob", aad, key), NoteDecryptError);
  });
  it("does not leak the text and uses a fresh nonce each time", () => {
    const a = encryptNoteText("my private idea", aad, key);
    assert.ok(a.startsWith("v1."));
    assert.ok(!a.includes("private"));
    assert.notEqual(a, encryptNoteText("my private idea", aad, key));
  });
  it("derives a notes key that is neither the raw key nor the admin-secrets key", () => {
    const derived = deriveNotesKey(key);
    assert.notEqual(derived, key);
    assert.notEqual(derived, deriveSecretsKey(key));
    assert.equal(Buffer.from(derived, "base64").length, 32);
    assert.equal(deriveNotesKey(key), derived);
  });
  it("rejects a data key that is not 32 random bytes", () => {
    assert.throws(() => deriveNotesKey("short"));
    assert.throws(() => encryptNoteText("x", aad, "short"));
  });
});
