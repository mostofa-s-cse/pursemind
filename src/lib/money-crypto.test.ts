import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { encryptSecret } from "./secrets";
import { AmountDecryptError, amountAad, decryptAmount, encryptAmount, requireDataKey } from "./money-crypto";

const key = randomBytes(32).toString("base64");
const other = randomBytes(32).toString("base64");
const aad = amountAad("transactions", "amount_enc", "row-1", "user-1");

describe("money-crypto", () => {
  it("round-trips positive, negative, zero and the largest safe integer", () => {
    for (const paisa of [12345, -999, 0, Number.MAX_SAFE_INTEGER]) {
      assert.equal(decryptAmount(encryptAmount(paisa, aad, key), aad, key), paisa);
    }
  });
  it("never contains the number and uses a fresh nonce each time", () => {
    const a = encryptAmount(987654321, aad, key);
    assert.ok(a.startsWith("v1."));
    assert.ok(!a.includes("987654321"));
    assert.notEqual(a, encryptAmount(987654321, aad, key));
  });
  it("gives every amount a ciphertext of the same length, so its size does not show the magnitude", () => {
    const len = (p: number) => encryptAmount(p, aad, key).length;
    assert.equal(len(5), len(9_999_999_999_999));
    assert.equal(len(-5), len(Number.MAX_SAFE_INTEGER));
  });
  it("still reads an amount that was sealed without padding", () => {
    assert.equal(decryptAmount(encryptSecret("12345", aad, key), aad, key), 12345);
  });
  it("binds the row, the user and the column through the AAD", () => {
    const blob = encryptAmount(500, aad, key);
    for (const wrong of [
      amountAad("transactions", "amount_enc", "row-2", "user-1"),
      amountAad("transactions", "amount_enc", "row-1", "user-2"),
      amountAad("transfers", "amount_enc", "row-1", "user-1"),
    ]) {
      assert.throws(() => decryptAmount(blob, wrong, key), AmountDecryptError);
    }
  });
  it("refuses another key, a changed blob and junk instead of returning 0", () => {
    const blob = encryptAmount(500, aad, key);
    assert.throws(() => decryptAmount(blob, aad, other), AmountDecryptError);
    const parts = blob.split(".");
    parts[3] = Buffer.from("tampered!").toString("base64url");
    assert.throws(() => decryptAmount(parts.join("."), aad, key), AmountDecryptError);
    assert.throws(() => decryptAmount("not-a-blob", aad, key), AmountDecryptError);
    assert.throws(() => decryptAmount("", aad, key), AmountDecryptError);
  });
  it("rejects a missing key and amounts that are not whole paisa", () => {
    assert.throws(() => requireDataKey(undefined), /DATA_ENCRYPTION_KEY/);
    assert.throws(() => encryptAmount(1, aad, ""), /DATA_ENCRYPTION_KEY/);
    assert.throws(() => encryptAmount(1.5, aad, key), /whole paisa/);
    assert.throws(() => encryptAmount(Number.NaN, aad, key), /whole paisa/);
    assert.throws(() => encryptAmount(Number.MAX_SAFE_INTEGER + 2, aad, key), /whole paisa/);
  });
});
