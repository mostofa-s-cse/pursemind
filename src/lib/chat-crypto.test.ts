import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { chatAad, ChatDecryptError, decryptChatText, deriveChatKey, encryptChatText } from "./chat-crypto";

const key = randomBytes(32).toString("base64");
const aad = chatAad("content_enc", "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222");

describe("chat crypto", () => {
  it("round-trips text, including Bangla and empty text", () => {
    for (const text of ["hello", "আপনার ব্যালেন্স ৳৪,৩২,৪৭০", ""]) assert.equal(decryptChatText(encryptChatText(text, aad, key), aad, key), text);
  });
  it("does not show the text in the ciphertext", () => {
    assert.equal(encryptChatText("secret balance", aad, key).includes("secret"), false);
  });
  it("refuses another row, another column, another user or another key", () => {
    const blob = encryptChatText("x", aad, key);
    const other = (c: "title_enc" | "content_enc", row: string, user: string) => chatAad(c, row, user);
    assert.throws(() => decryptChatText(blob, other("content_enc", "33333333-3333-3333-3333-333333333333", "22222222-2222-2222-2222-222222222222"), key), ChatDecryptError);
    assert.throws(() => decryptChatText(blob, other("title_enc", "11111111-1111-1111-1111-111111111111", "22222222-2222-2222-2222-222222222222"), key), ChatDecryptError);
    assert.throws(() => decryptChatText(blob, other("content_enc", "11111111-1111-1111-1111-111111111111", "44444444-4444-4444-4444-444444444444"), key), ChatDecryptError);
    assert.throws(() => decryptChatText(blob, aad, randomBytes(32).toString("base64")), ChatDecryptError);
  });
  it("derives a key that differs from the data key", () => {
    assert.notEqual(deriveChatKey(key), key);
  });
});
