import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { amountAad, decryptAmount } from "@/lib/money-crypto";
import { buildTransfer } from "./build-transfer";

const key = randomBytes(32).toString("base64");
let n = 0;
const base = {
  userId: "u1",
  fromAccountId: "a1",
  toAccountId: "a2",
  amount: 500.5,
  fee: 0,
  date: "2026-10-30",
  description: "rent share",
  requestId: "req-1",
  feeCategoryId: "cat-fee",
  newId: () => `id-${++n}`,
};
const paisa = (table: string, col: string, id: string, blob: string | null | undefined) => decryptAmount(blob!, amountAad(table, col, id, "u1"), key);

describe("buildTransfer", () => {
  it("makes the transfer and two legs, out of the source and into the destination, all encrypted", () => {
    const { transfer, transactions } = buildTransfer(base, key);
    assert.equal(paisa("transfers", "amount_enc", transfer.id, transfer.amount_enc), 50050);
    assert.equal(paisa("transfers", "fee_enc", transfer.id, transfer.fee_enc), 0);
    assert.equal(transfer.client_request_id, "req-1");
    assert.equal(transactions.length, 2);
    const [out, inn] = transactions;
    assert.deepEqual([out.account_id, out.is_outflow, out.type, out.transfer_id], ["a1", true, "transfer", transfer.id]);
    assert.deepEqual([inn.account_id, inn.is_outflow, inn.type], ["a2", false, "transfer"]);
    for (const t of transactions) assert.equal(paisa("transactions", "amount_enc", t.id, t.amount_enc), 50050);
    assert.equal(JSON.stringify(transactions).includes("50050"), false);
  });
  it("adds an expense leg for the fee on the source account, in the transfer-fees category", () => {
    const { transactions } = buildTransfer({ ...base, fee: 12.34 }, key);
    assert.equal(transactions.length, 3);
    const fee = transactions[2];
    assert.deepEqual([fee.type, fee.account_id, fee.category_id, fee.is_outflow], ["expense", "a1", "cat-fee", false]);
    assert.equal(paisa("transactions", "amount_enc", fee.id, fee.amount_enc), 1234);
  });
  it("rejects a non-positive amount, a negative fee and the same account twice before building anything", () => {
    assert.throws(() => buildTransfer({ ...base, amount: 0 }, key), /amount/);
    assert.throws(() => buildTransfer({ ...base, amount: -5 }, key), /amount/);
    assert.throws(() => buildTransfer({ ...base, fee: -1 }, key), /fee/);
    assert.throws(() => buildTransfer({ ...base, toAccountId: "a1" }, key), /differ/);
  });
  it("is exact for amounts like 0.1 + 0.2 style decimals", () => {
    const { transfer } = buildTransfer({ ...base, amount: 1234567.89 }, key);
    assert.equal(paisa("transfers", "amount_enc", transfer.id, transfer.amount_enc), 123456789);
  });
});
