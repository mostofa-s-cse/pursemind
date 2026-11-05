import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { amountAad, encryptAmount } from "@/lib/money-crypto";
import { plainRecurring, plainTransaction, plainTransfer } from "./row-mappers";

const key = randomBytes(32).toString("base64");
const user_id = "u1";
const e = (table: string, col: string, id: string, paisa: number) => encryptAmount(paisa, amountAad(table, col, id, user_id), key);

describe("row mappers", () => {
  it("turns amount_enc into a rupee amount and drops the ciphertext and plaintext columns", () => {
    const row = { id: "t1", user_id, description: "x", amount: null, amount_enc: e("transactions", "amount_enc", "t1", 123456) };
    const out = plainTransaction(row, key);
    assert.equal(out.amount, 1234.56);
    assert.equal(out.description, "x");
    assert.equal("amount_enc" in out, false);
  });
  it("decrypts a transfer's amount and fee", () => {
    const row = { id: "f1", user_id, amount: null, fee: null, amount_enc: e("transfers", "amount_enc", "f1", 50000), fee_enc: e("transfers", "fee_enc", "f1", 1500) };
    const out = plainTransfer(row, key);
    assert.deepEqual([out.amount, out.fee], [500, 15]);
    assert.equal("fee_enc" in out, false);
  });
  it("decrypts a recurring rule's amount", () => {
    const row = { id: "r1", user_id, amount: null, amount_enc: e("recurring_transactions", "amount_enc", "r1", 99900) };
    assert.equal(plainRecurring(row, key).amount, 999);
  });
  it("throws for a row copied from another row or left unencrypted", () => {
    assert.throws(() => plainTransaction({ id: "t2", user_id, amount: null, amount_enc: e("transactions", "amount_enc", "t1", 5) }, key));
    assert.throws(() => plainTransaction({ id: "t2", user_id, amount: 5, amount_enc: null }, key), /not encrypted/);
  });
});
