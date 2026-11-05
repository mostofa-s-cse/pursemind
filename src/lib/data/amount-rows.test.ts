import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { amountAad, encryptAmount } from "@/lib/money-crypto";
import { decryptRows, signedPaisa } from "./amount-rows";

const key = randomBytes(32).toString("base64");
const user_id = "user-1";
const tx = (id: string, type: string, paisa: number, is_outflow = false) => ({
  id,
  user_id,
  type,
  is_outflow,
  amount_enc: encryptAmount(paisa, amountAad("transactions", "amount_enc", id, user_id), key),
});

describe("signedPaisa", () => {
  it("is positive for income, negative for expense", () => {
    assert.equal(signedPaisa(tx("a", "income", 1000), key), 1000);
    assert.equal(signedPaisa(tx("b", "expense", 250), key), -250);
  });
  it("follows is_outflow for transfer and adjustment legs", () => {
    assert.equal(signedPaisa(tx("c", "transfer", 700, true), key), -700);
    assert.equal(signedPaisa(tx("d", "transfer", 700, false), key), 700);
    assert.equal(signedPaisa(tx("e", "adjustment", 40, true), key), -40);
    assert.equal(signedPaisa(tx("f", "adjustment", 40, false), key), 40);
  });
});

describe("decryptRows", () => {
  it("adds paisa to every row", () => {
    const rows = decryptRows("transactions", "amount_enc", [tx("a", "income", 1), tx("b", "expense", 99)], key);
    assert.deepEqual(rows.map((r) => r.paisa), [1, 99]);
  });
  it("throws when a row's ciphertext belongs to another row", () => {
    const stolen = { ...tx("a", "income", 1), id: "b" };
    assert.throws(() => decryptRows("transactions", "amount_enc", [stolen], key));
  });
  it("throws when a row has no ciphertext yet", () => {
    assert.throws(() => decryptRows("transactions", "amount_enc", [{ id: "a", user_id, amount_enc: null }], key), /not encrypted/);
  });
});
