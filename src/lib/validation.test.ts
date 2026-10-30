import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { moneyInput, nonNegativeMoney } from "./validation";
import { accountSchema } from "@/features/accounts/schemas";
import { budgetSchema } from "@/features/budgets/schemas";
import { contributionSchema, goalSchema } from "@/features/goals/schemas";
import { signInSchema, signUpSchema } from "@/features/auth/schemas";
import { transactionSchema } from "@/features/transactions/schemas";
import { transferSchema } from "@/features/transfers/schemas";

const U = "123e4567-e89b-42d3-a456-426614174000";
const U2 = "123e4567-e89b-42d3-a456-426614174001";

describe("money input", () => {
  it("parses plain, comma and Bangla-digit amounts to numbers", () => {
    assert.equal(moneyInput.parse("1500.50"), 1500.5);
    assert.equal(moneyInput.parse("1,500"), 1500);
    assert.equal(moneyInput.parse("১২৩৪.৫০"), 1234.5);
    assert.equal(moneyInput.parse("  42  "), 42);
  });
  it("rejects zero, negatives, 3 decimals, text, exponents, huge values", () => {
    for (const bad of ["0", "0.00", "-5", "12.345", "abc", "1e9", "", "১২৩.৪৫৬", "1".repeat(16), "9".repeat(20)]) assert.equal(moneyInput.safeParse(bad).success, false, bad);
  });
  it("non-negative money allows zero and blank", () => {
    assert.equal(nonNegativeMoney.parse(""), 0);
    assert.equal(nonNegativeMoney.parse("0"), 0);
    assert.equal(nonNegativeMoney.safeParse("-1").success, false);
  });
});

describe("feature schemas", () => {
  it("transaction: strings in, numbers out, strict enums and uuids", () => {
    const ok = transactionSchema.parse({ type: "expense", accountId: U, amount: "250", categoryId: "", date: "2026-10-28", description: "  bazar ", requestId: U2 });
    assert.equal(ok.amount, 250);
    assert.equal(ok.categoryId, null);
    assert.equal(ok.description, "bazar");
    assert.equal(transactionSchema.safeParse({ type: "transfer", accountId: U, amount: "1", date: "2026-10-28" }).success, false);
    assert.equal(transactionSchema.safeParse({ type: "expense", accountId: "x", amount: "1", date: "2026-10-28" }).success, false);
    assert.equal(transactionSchema.safeParse({ type: "expense", accountId: U, amount: "1", date: "2026-02-30" }).success, false);
    assert.equal(transactionSchema.safeParse({ type: "expense", accountId: U, amount: "1", date: "2026-10-28", notes: "x".repeat(1001) }).success, false);
  });
  it("transfer: different accounts, non-negative fee", () => {
    const base = { fromAccountId: U, toAccountId: U2, amount: "100", fee: "5", date: "2026-10-28" };
    assert.equal(transferSchema.safeParse(base).success, true);
    assert.equal(transferSchema.safeParse({ ...base, toAccountId: U }).success, false);
    assert.equal(transferSchema.safeParse({ ...base, fee: "-1" }).success, false);
  });
  it("account: name, type, provider, last4 and colour", () => {
    const base = { name: "bKash", type: "mobile_wallet", provider: "bkash", openingBalance: "5000", accountLast4: "1234", color: "#e2136e", icon: "smartphone" };
    assert.equal(accountSchema.safeParse(base).success, true);
    assert.equal(accountSchema.safeParse({ ...base, accountLast4: "12345" }).success, false);
    assert.equal(accountSchema.safeParse({ ...base, color: "red" }).success, false);
    assert.equal(accountSchema.safeParse({ ...base, type: "crypto" }).success, false);
    assert.equal(accountSchema.safeParse({ ...base, name: "" }).success, false);
  });
  it("budget and goals", () => {
    assert.equal(budgetSchema.safeParse({ categoryId: U, month: "2026-10-01", amount: "1000" }).success, true);
    assert.equal(budgetSchema.safeParse({ categoryId: U, month: "2026-10-15", amount: "1000" }).success, false);
    assert.equal(goalSchema.safeParse({ name: "Laptop", targetAmount: "90000", targetDate: "2027-06-30", color: "#f59e0b", icon: "laptop" }).success, true);
    assert.equal(contributionSchema.safeParse({ goalId: U, kind: "steal", amount: "1", date: "2026-10-28" }).success, false);
  });
  it("sign-in only checks length; sign-up enforces strength", () => {
    assert.equal(signInSchema.safeParse({ email: "a@b.com", password: "password123" }).success, true);
    assert.equal(signInSchema.safeParse({ email: "not-an-email", password: "password123" }).success, false);
    const ok = { email: "a@b.com", fullName: "A", acceptTerms: true };
    assert.equal(signUpSchema.safeParse({ ...ok, password: "password123" }).success, false);
    assert.equal(signUpSchema.safeParse({ ...ok, password: "Password123" }).success, true);
    assert.equal(signUpSchema.safeParse({ ...ok, password: "Pass1" }).success, false);
    // Consent is required, not optional: missing or unticked fails.
    assert.equal(signUpSchema.safeParse({ ...ok, password: "Password123", acceptTerms: false }).success, false);
    assert.equal(signUpSchema.safeParse({ email: "a@b.com", fullName: "A", password: "Password123" }).success, false);
  });
});
