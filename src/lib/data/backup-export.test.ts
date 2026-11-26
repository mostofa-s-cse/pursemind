import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { describe, it } from "node:test";
import { backupSchema } from "@/lib/schemas/api";
import { amountAad, encryptAmount } from "@/lib/money-crypto";
import { decryptNoteText, encryptNoteText, notesAad } from "@/lib/notes-crypto";
import { toBackupRow } from "./backup-export";

const key = randomBytes(32).toString("base64");
const user_id = "u1";
const e = (table: string, col: string, id: string, paisa: number) => encryptAmount(paisa, amountAad(table, col, id, user_id), key);

describe("toBackupRow", () => {
  it("writes plain rupee amounts in the shape the restore schema accepts, without ciphertext or the user id", () => {
    const a = toBackupRow("accounts", { id: "a1", user_id, name: "A", opening_balance: null, current_balance: null, opening_balance_enc: e("accounts", "opening_balance_enc", "a1", 100050) }, key);
    assert.deepEqual([a.opening_balance, "opening_balance_enc" in a, "current_balance" in a, "user_id" in a], [1000.5, false, false, false]);
    const t = toBackupRow("transactions", { id: "t1", user_id, amount: null, amount_enc: e("transactions", "amount_enc", "t1", 1234), signed_amount: null }, key);
    assert.deepEqual([t.amount, "amount_enc" in t, "signed_amount" in t], [12.34, false, false]);
    const f = toBackupRow("transfers", { id: "f1", user_id, amount: null, fee: null, amount_enc: e("transfers", "amount_enc", "f1", 5000), fee_enc: e("transfers", "fee_enc", "f1", 125) }, key);
    assert.deepEqual([f.amount, f.fee], [50, 1.25]);
    const r = toBackupRow("recurring_transactions", { id: "r1", user_id, amount: null, amount_enc: e("recurring_transactions", "amount_enc", "r1", 99900) }, key);
    assert.equal(r.amount, 999);
  });
  it("leaves tables without encrypted amounts alone (still dropping user_id and is_settled)", () => {
    const b = toBackupRow("budgets", { id: "b1", user_id, amount: 500, month: "2026-10-01" }, key);
    assert.deepEqual(b, { id: "b1", amount: 500, month: "2026-10-01" });
  });
  it("writes a split line as rupees with its position and drops the transaction's split_category_ids", () => {
    const l = toBackupRow("transaction_splits", { id: "s1", user_id, transaction_id: "t1", category_id: "c1", position: 2, amount_enc: e("transaction_splits", "amount_enc", "s1", 250) }, key);
    assert.deepEqual(l, { id: "s1", transaction_id: "t1", category_id: "c1", position: 2, amount: 2.5 });
    const t = toBackupRow("transactions", { id: "t1", user_id, amount_enc: e("transactions", "amount_enc", "t1", 1234), split_category_ids: ["c1"] }, key);
    assert.deepEqual([t.id, "split_category_ids" in t], ["t1", false]);
  });
  it("round-trips through the restore schema", () => {
    const parsed = backupSchema.safeParse({
      app: "pursemind", version: 1,
      accounts: [toBackupRow("accounts", { id: "11111111-1111-4111-8111-111111111111", user_id, name: "A", type: "cash", opening_balance: null, opening_balance_enc: e("accounts", "opening_balance_enc", "11111111-1111-4111-8111-111111111111", 100) }, key)],
    });
    assert.equal(parsed.success && parsed.data.accounts[0].opening_balance, 1);
  });
  it("keeps the transaction id and split lines through the restore schema, and restores files without lines", () => {
    const tx = "22222222-2222-4222-8222-222222222222";
    const line = toBackupRow("transaction_splits", { id: "s1", user_id, transaction_id: tx, category_id: null, position: 0, amount_enc: e("transaction_splits", "amount_enc", "s1", 250) }, key);
    const parsed = backupSchema.parse({
      app: "pursemind", version: 1,
      transactions: [{ id: tx, account_id: "11111111-1111-4111-8111-111111111111", type: "expense", amount: 5, transaction_date: "2026-11-01" }],
      transaction_splits: [line],
    });
    assert.deepEqual([parsed.transactions[0].id, parsed.transaction_splits[0].amount, parsed.transaction_splits[0].position], [tx, 2.5, 0]);
    assert.deepEqual(backupSchema.parse({ app: "pursemind", version: 1 }).transaction_splits, []);
  });
});

describe("toBackupRow for notes", () => {
  it("writes the note as plain title and body text, without ciphertext, version or trash state", () => {
    const body = JSON.stringify({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "হ্যালো" }] }] });
    const row = {
      id: "n1", user_id, folder_id: "f1", pinned: true, version: 7, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-02T00:00:00Z", deleted_at: null,
      title_enc: encryptNoteText("Bazar", notesAad("title_enc", "n1", user_id), key), body_enc: encryptNoteText(body, notesAad("body_enc", "n1", user_id), key),
    };
    const out = toBackupRow("notes", row, key);
    assert.equal(out.title, "Bazar");
    assert.equal(out.body, body);
    assert.deepEqual(["title_enc" in out, "body_enc" in out, "user_id" in out, "version" in out, "deleted_at" in out], [false, false, false, false, false]);
    assert.equal(out.folder_id, "f1");
    assert.equal(out.pinned, true);
    assert.equal(decryptNoteText(row.title_enc, notesAad("title_enc", "n1", user_id), key), "Bazar");
  });
  it("leaves folders and todos as they are, minus the user id", () => {
    assert.deepEqual(toBackupRow("note_folders", { id: "f1", user_id, name: "Ideas", created_at: "2026-11-01T00:00:00Z" }, key), { id: "f1", name: "Ideas", created_at: "2026-11-01T00:00:00Z" });
    assert.deepEqual(toBackupRow("todos", { id: "t1", user_id, title: "Pay", due_date: "2026-11-30", done: false, done_at: null, created_at: "2026-11-01T00:00:00Z" }, key).title, "Pay");
  });
  it("produces rows the restore schema accepts", () => {
    const U = (n: number) => `123e4567-e89b-42d3-a456-4266141740${String(n).padStart(2, "0")}`;
    const note = toBackupRow("notes", { id: U(1), user_id, folder_id: U(2), pinned: false, version: 1, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z", deleted_at: null,
      title_enc: encryptNoteText("t", notesAad("title_enc", U(1), user_id), key), body_enc: encryptNoteText('{"type":"doc"}', notesAad("body_enc", U(1), user_id), key) }, key);
    const folder = toBackupRow("note_folders", { id: U(2), user_id, name: "F", created_at: "2026-11-01T00:00:00Z" }, key);
    const todo = toBackupRow("todos", { id: U(3), user_id, title: "T", due_date: null, done: true, done_at: "2026-11-02T00:00:00Z", created_at: "2026-11-01T00:00:00Z" }, key);
    assert.equal(backupSchema.safeParse({ app: "pursemind", version: 1, notes: [note], note_folders: [folder], todos: [todo] }).success, true);
  });
});
