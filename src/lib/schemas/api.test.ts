import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { authCallbackSchema, backupSchema, exportQuerySchema, receiptUploadSchema } from "./api";

const U = (n: number) => `123e4567-e89b-42d3-a456-4266141740${String(n).padStart(2, "0")}`;

describe("export query", () => {
  it("accepts valid formats and optional range", () => {
    assert.equal(exportQuerySchema.safeParse({ format: "csv" }).success, true);
    assert.equal(exportQuerySchema.safeParse({ format: "pdf", from: "2026-01-01", to: "2026-12-31" }).success, true);
  });
  it("rejects unknown formats, reversed or huge ranges", () => {
    assert.equal(exportQuerySchema.safeParse({ format: "exe" }).success, false);
    assert.equal(exportQuerySchema.safeParse({ format: "csv", from: "2026-12-31", to: "2026-01-01" }).success, false);
    assert.equal(exportQuerySchema.safeParse({ format: "csv", from: "2000-01-01", to: "2026-01-01" }).success, false);
    assert.equal(exportQuerySchema.safeParse({}).success, false);
  });
});

describe("auth callback and upload", () => {
  it("callback code", () => {
    assert.equal(authCallbackSchema.safeParse({ code: "abcdef123456" }).success, true);
    assert.equal(authCallbackSchema.safeParse({ code: null }).success, false);
    assert.equal(authCallbackSchema.safeParse({ code: "x".repeat(600) }).success, false);
  });
  it("receipt upload checks type and size", () => {
    const ok = new File([new Uint8Array(10)], "r.png", { type: "image/png" });
    assert.equal(receiptUploadSchema.safeParse({ file: ok }).success, true);
    assert.equal(receiptUploadSchema.safeParse({ file: new File([new Uint8Array(10)], "r.svg", { type: "image/svg+xml" }) }).success, false);
    assert.equal(receiptUploadSchema.safeParse({ file: new File([], "empty.png", { type: "image/png" }) }).success, false);
    assert.equal(receiptUploadSchema.safeParse({ file: "not a file" }).success, false);
  });
});

describe("backup file: notes and todos", () => {
  const base = { app: "pursemind", version: 1 };
  it("accepts an older file with none of the new arrays, defaulting them to empty", () => {
    const r = backupSchema.parse(base);
    assert.deepEqual([r.notes, r.note_folders, r.todos], [[], [], []]);
  });
  it("accepts notes, folders and todos and rejects broken ones", () => {
    const note = { id: U(1), folder_id: null, title: "t", body: '{"type":"doc"}', pinned: false, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z" };
    assert.equal(backupSchema.safeParse({ ...base, notes: [note], note_folders: [{ id: U(2), name: "F", created_at: "2026-11-01T00:00:00Z" }], todos: [{ id: U(3), title: "T", due_date: "2026-11-30", done: false, done_at: null, created_at: "2026-11-01T00:00:00Z" }] }).success, true);
    assert.equal(backupSchema.safeParse({ ...base, notes: [{ ...note, id: "x" }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...base, notes: [{ ...note, body: "x".repeat(200_001) }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...base, notes: [{ ...note, body: "not json" }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...base, notes: [{ ...note, body: '{"type":"paragraph"}' }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...base, notes: [{ ...note, body: "[1,2]" }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...base, todos: [{ id: U(3), title: "T", due_date: "2026-02-30", done: false, done_at: null, created_at: "2026-11-01T00:00:00Z" }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...base, todos: [{ id: U(3), title: "", due_date: null, done: false, done_at: null, created_at: "2026-11-01T00:00:00Z" }] }).success, false);
  });
});

describe("backup file", () => {
  const minimal = { app: "pursemind", version: 1 };
  it("restores backups made before the rename (hisabai) as well as new ones", () => {
    assert.equal(backupSchema.safeParse({ app: "hisabai", version: 1 }).success, true);
    assert.equal(backupSchema.safeParse({ app: "pursemind", version: 1 }).success, true);
  });
  it("accepts an empty backup and fills defaults", () => {
    const r = backupSchema.parse(minimal);
    assert.deepEqual(r.accounts, []);
    assert.deepEqual(r.transactions, []);
  });
  it("accepts numbers and numeric strings for money and strips unknown keys", () => {
    const r = backupSchema.parse({
      ...minimal,
      accounts: [{ id: U(1), name: "DBBL", type: "bank", opening_balance: "1500.50", user_id: "attacker", evil: true }],
      transactions: [{ account_id: U(1), type: "expense", amount: 12.5, transaction_date: "2026-10-28", receipt_url: null }],
    });
    assert.equal(r.accounts[0].opening_balance, 1500.5);
    assert.equal("user_id" in r.accounts[0], false);
    assert.equal("evil" in r.accounts[0], false);
  });
  it("bounds a restored split position to the smallint column", () => {
    const split = (position: number) => ({ ...minimal, transaction_splits: [{ transaction_id: U(1), category_id: null, amount: 10, position }] });
    assert.equal(backupSchema.safeParse(split(0)).success, true);
    assert.equal(backupSchema.safeParse(split(40000)).success, false);
  });
  it("rejects wrong app/version, bad ids, bad dates, bad enums, wrong money type", () => {
    assert.equal(backupSchema.safeParse({ app: "other", version: 1 }).success, false);
    assert.equal(backupSchema.safeParse({ app: "pursemind", version: 2 }).success, false);
    assert.equal(backupSchema.safeParse({ ...minimal, accounts: [{ id: "x", name: "a", type: "bank", opening_balance: 1 }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...minimal, accounts: [{ id: U(1), name: "a", type: "crypto", opening_balance: 1 }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...minimal, transactions: [{ account_id: U(1), type: "expense", amount: 1, transaction_date: "2026-02-30" }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...minimal, transactions: [{ account_id: U(1), type: "expense", amount: "abc", transaction_date: "2026-02-01" }] }).success, false);
    assert.equal(backupSchema.safeParse({ ...minimal, accounts: "nope" }).success, false);
  });
  it("bounds row counts and field lengths", () => {
    const tx = { account_id: U(1), type: "expense", amount: 1, transaction_date: "2026-10-28" };
    assert.equal(backupSchema.safeParse({ ...minimal, transactions: Array.from({ length: 100_001 }, () => tx) }).success, false);
    assert.equal(backupSchema.safeParse({ ...minimal, transactions: [{ ...tx, notes: "x".repeat(2001) }] }).success, false);
  });
});
