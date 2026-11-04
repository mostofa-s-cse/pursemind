# Encrypt Amounts, Phase 1 (money movement) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A copy of the database alone (no server env) reveals no money amount in `transactions`, `transfers`, `recurring_transactions` or `accounts`.

**Architecture:** Amounts are AES-256-GCM encrypted in the app (Next.js server and worker) with a new master key `DATA_ENCRYPTION_KEY`, one `amount_enc text` column per amount, row id and user id bound in as AAD. This is encryption, not hashing: a hash cannot be shown or summed. Postgres can no longer add amounts, so the balance trigger, the five report RPCs, `create_transfer`, `process_recurring_*` and `restore_backup` move to TypeScript. Account balance is no longer stored: it is `opening + sum(decrypted signed amounts)` computed on read (no lost-update race, no trigger). Dates, types, categories and account ids stay plaintext (needed for filtering and RLS); only money is hidden.

**Tech Stack:** Next.js (see `node_modules/next/dist/docs/`), Supabase Postgres + RLS, `node:crypto`, `node --test` with `tsx`, SQL tests via `pnpm test:sql`, worker in `worker/`.

**Spec:** Conversation decision 2026-11-05 (user: "sob amount hash kore database a save korba", answered: protect against DB leak; phase-wise, transactions and account balances first). Existing pattern to reuse: `src/lib/secrets.ts` (`encryptSecret`/`decryptSecret`, format `v1.<iv>.<tag>.<ct>`).

## Global Constraints

- Master key: env `DATA_ENCRYPTION_KEY`, 32 random bytes base64 (same rule as `isMasterKey` in `src/lib/secrets.ts`). It is a different key from `SECRETS_ENCRYPTION_KEY`. Never stored in the DB, never logged.
- Plaintext inside the ciphertext is the amount as an integer string of paisa (`toPaisa` in `src/lib/money.ts`), never a float.
- AAD format: `amt:<table>:<column>:<row id>:<user id>`.
- Ciphertext format keeps the `v1.` prefix so keys can be rotated later.
- The app fails closed: if `DATA_ENCRYPTION_KEY` is missing or a ciphertext cannot be decrypted, the request errors; it never shows 0.
- Money stays `numeric(18,2)` semantics: sums are done on integer paisa.
- Phase 2 (not in this plan): `budgets`, `savings_goals`, `goal_contributions`, `debts`, `debt_payments`, `financial_insights`, notification text. Their plaintext columns stay as they are.
- Work on `dev`. Test against `pnpm build && pnpm start`, not `next dev`. Remove `.playwright-mcp/` before committing.

## Review Focus

- Missing or wrong `DATA_ENCRYPTION_KEY` at boot or request time: error, never a zero balance.
- A ciphertext copied from row A into row B (or another user's row): must fail to decrypt (AAD).
- Two tabs adding transactions at once to the same account: balance must equal opening plus all rows (no lost update).
- Fractional amounts (`0.1 + 0.2`, `1234567.89`): sums must be exact to the paisa.
- Existing plaintext rows during rollout: backfill must be idempotent and re-runnable; nothing may be dropped until zero plaintext rows remain.
- Recurring transactions due while the user is offline: the worker must still create them with encrypted amounts.
- Backup export then restore into a fresh user: balances identical, no plaintext amount in the DB afterwards.

---

## File Structure

- Create `src/lib/money-crypto.ts`: `encryptAmount`, `decryptAmount`, key loading. One responsibility: amount <-> ciphertext.
- Create `src/lib/data/amount-rows.ts`: decrypt helpers for row sets (`withAmount`, `signedPaisa`).
- Create `src/lib/data/aggregates.ts`: pure TS replacements for `category_totals`, `cashflow`, `account_balance_history`, `account_totals`, `net_worth_by_month`.
- Modify `src/lib/data/{transactions,accounts,reports,report-data,dashboard}.ts`, `src/features/{transactions,accounts,transfers,recurring}/actions.ts`, `src/app/api/backup/route.ts`, `worker/jobs/restore-backup.ts`, `worker/jobs/ai-insight.ts` (reads amounts), `src/lib/env.ts`, `.env.example`.
- Create `worker/jobs/recurring.ts`: replaces `process_recurring_all` cron.
- Create migrations `20261105000027_amount_columns.sql` (add columns, drop trigger and generated column) and `20261105000028_drop_plain_amounts.sql` (drop plaintext columns and old functions, after backfill).
- Create `scripts/encrypt-existing-amounts.ts` (idempotent backfill).
- Update SQL tests (`rls.test.sql`, `account-details.test.sql`, `account-deletion.test.sql`) and `docs/PROJECT_STATUS.md`, `docs/SECURITY_PLAN.md`.

---

### Task 1: Amount crypto module

**Files:**
- Create: `src/lib/money-crypto.ts`
- Test: `src/lib/money-crypto.test.ts`
- Modify: `src/lib/env.ts` (add `DATA_ENCRYPTION_KEY: optional(z.string().refine(isMasterKey, ...))`, required when `NODE_ENV=production`), `.env.example`

**Interfaces:**
- Produces:
  - `amountAad(table: string, column: string, rowId: string, userId: string): string`
  - `encryptAmount(paisa: number, aad: string, key?: string): string`
  - `decryptAmount(blob: string, aad: string, key?: string): number` (throws `AmountDecryptError`, never returns 0 on failure)
  - `class AmountDecryptError extends Error`
  - `key` defaults to `env.DATA_ENCRYPTION_KEY`; throws if unset.
  - Reuses `encryptSecret`/`decryptSecret` from `src/lib/secrets.ts` with the AAD as `name`.

- [ ] **Step 1: Write failing tests** in `money-crypto.test.ts`: round-trip `12345` and `-999` and `0`; same input gives different ciphertext; wrong AAD (other row id, other user id, other column) throws `AmountDecryptError`; tampered blob throws; missing key throws; non-integer paisa input (`1.5`) throws; `MAX_SAFE_INTEGER` round-trips.
- [ ] **Step 2: Run** `pnpm test` filtered to this file; expect FAIL (module missing).
- [ ] **Step 3: Implement** the signatures above; paisa is serialised with `String(n)` and parsed back with a strict integer check.
- [ ] **Step 4: Run tests**; expect PASS. Run `pnpm exec tsc --noEmit`.
- [ ] **Step 5: Commit** `feat(security): encrypt money amounts with AES-GCM (crypto module)`.

---

### Task 2: Schema migration 027 and row helpers

**Files:**
- Create: `supabase/migrations/20261105000027_amount_columns.sql`, `src/lib/data/amount-rows.ts`
- Test: `src/lib/data/amount-rows.test.ts`, `supabase/tests/amount-columns.test.sql`
- Modify: `src/types/database.ts` (regenerate with the project's supabase types command)

**Interfaces:**
- Produces:
  - Columns added: `transactions.amount_enc text`, `transfers.amount_enc text`, `transfers.fee_enc text`, `recurring_transactions.amount_enc text`, `accounts.opening_balance_enc text`.
  - Plaintext `amount`/`opening_balance`/`current_balance` made nullable with the `amount > 0` check dropped; `transactions.signed_amount` generated column dropped; trigger `transactions_balance` and `accounts_sync_opening` dropped.
  - `signedPaisa(row: { type: string; is_outflow: boolean; amount_enc: string; id: string; user_id: string }): number` (income `+`, expense `-`, transfer/adjustment by `is_outflow`, same rule as the old generated column).
  - `decryptRows<T>(table: string, column: string, rows: T[]): (T & { paisa: number })[]`.

- [ ] **Step 1: Write failing tests**: `signedPaisa` for each of income, expense, transfer out, transfer in, adjustment out/in; a SQL test that inserting a transaction with only `amount_enc` succeeds and does NOT change any balance column.
- [ ] **Step 2: Run** both; expect FAIL.
- [ ] **Step 3: Write the migration** (idempotent, additive; plaintext columns are kept nullable until Task 8) and implement the helpers.
- [ ] **Step 4: Run** `pnpm test`, `pnpm test:sql`, `tsc`; expect PASS.
- [ ] **Step 5: Commit** `feat(db): encrypted amount columns, drop balance trigger`.

---

### Task 3: Pure aggregations (replace the five report RPCs)

**Files:**
- Create: `src/lib/data/aggregates.ts`
- Test: `src/lib/data/aggregates.test.ts`

**Interfaces:**
- Consumes: `decryptRows`, `signedPaisa` (Task 2).
- Produces (all pure, input is decrypted rows, output matches the old SQL function row shape in `src/types/database.ts`):
  - `accountBalances(accounts, txs): Map<accountId, paisa>` = opening + sum(signed)
  - `categoryTotals(txs, { from, to, kind }): { category_id: string | null; total: number }[]`
  - `cashflow(txs, { from, to, bucket }): { bucket: string; income: number; expense: number }[]`
  - `accountBalanceHistory(account, txs, { from, to }): { day: string; balance: number }[]`
  - `accountTotals(txs, { from, to }): { account_id: string; income: number; expense: number }[]`
  - `netWorthByMonth(accounts, txs, months: number): { month: string; net_worth: number }[]`

- [ ] **Step 1: Write failing tests** with fixtures that include `0.1 + 0.2` style paisa, transfers (excluded from income/expense but included in balance), adjustments, accounts with no transactions, empty ranges, Asia/Dhaka month boundaries. Add golden expectations copied from the current SQL functions run against `pnpm seed:dev` data.
- [ ] **Step 2: Run**; expect FAIL.
- [ ] **Step 3: Implement** each function on integer paisa; month bucketing uses the date string, not `Date` (no timezone drift).
- [ ] **Step 4: Run**; expect PASS.
- [ ] **Step 5: Commit** `feat(reports): amount aggregations in TypeScript`.

---

### Task 4: Read path (transactions, accounts, reports, dashboard)

**Files:**
- Modify: `src/lib/data/{transactions,accounts,reports,report-data,dashboard}.ts`, `src/app/(app)/{dashboard,accounts,accounts/[id],transactions,reports,calendar,transfers}/page.tsx`, `src/features/dashboard/*`, `src/features/transactions/{transaction-row,filters}.tsx`
- Test: `src/lib/data/accounts.test.ts` (data layer with a stubbed Supabase client)

**Interfaces:**
- Consumes: Task 3 aggregates.
- Produces: `listAccountsWithBalance(supabase, userId): Promise<(Account & { balance: number })[]>`; every page that read `current_balance`, `amount` or called the five RPCs now uses these. Search tool: `grep -rnE "current_balance|\.amount|rpc\(\"(category_totals|cashflow|account_balance_history|account_totals|net_worth_by_month)" src`.

- [ ] **Step 1: Write failing test**: balance of an account with 3 rows equals opening plus signed sum; a row that fails to decrypt makes the loader throw.
- [ ] **Step 2: Run**; expect FAIL.
- [ ] **Step 3: Replace** each read site; transaction search by amount (if any) filters after decrypt.
- [ ] **Step 4: Run** `pnpm test`, `tsc`, `pnpm lint`; expect PASS.
- [ ] **Step 5: Commit** `feat(data): read amounts through decryption`.

---

### Task 5: Write path (transactions, accounts, transfers, recurring forms)

**Files:**
- Modify: `src/features/transactions/actions.ts`, `src/features/accounts/actions.ts`, `src/features/transfers/actions.ts`, `src/features/recurring/actions.ts`
- Test: `src/features/transfers/transfer.test.ts`

**Interfaces:**
- Produces: `createTransferAction` inserts the `transfers` row and its 2 (or 3, with fee) `transactions` rows in one request with pre-generated UUIDs (so the AAD can contain the row id), all `amount_enc`; same for single transactions, account opening balance, recurring rule. Replaces `create_transfer` RPC. If a later insert fails, the earlier rows are deleted (compensating delete) so no half transfer remains.

- [ ] **Step 1: Write failing test** (stubbed client): fee > 0 yields 3 transaction rows with the right `is_outflow` and fee row type `expense`; amount <= 0 or fee < 0 is rejected before any insert; failure on the 2nd insert triggers cleanup.
- [ ] **Step 2: Run**; expect FAIL.
- [ ] **Step 3: Implement** with `encryptAmount` and `crypto.randomUUID()`.
- [ ] **Step 4: Run** tests, `tsc`; expect PASS.
- [ ] **Step 5: Commit** `feat(data): write amounts encrypted, transfers in TypeScript`.

---

### Task 6: Recurring in the worker

**Files:**
- Create: `worker/jobs/recurring.ts`
- Modify: `worker/jobs/index.ts`, `worker/env.ts` (`DATA_ENCRYPTION_KEY`), `src/app/(app)/layout.tsx` comment, `src/features/recurring/actions.ts` (drop the `process_recurring` call)
- Test: `worker/jobs/recurring.test.ts`

**Interfaces:**
- Produces: `runRecurringForUser(client, userId, today: string): Promise<number>` (count created) and a daily scheduled job. Same rule as `process_recurring_for` in migration 007 (read it first and port it exactly: catch up missed runs, advance `next_run_date`, stop at `end_date`, idempotent per `recurring_id` + date).

- [ ] **Step 1: Write failing tests**: monthly rule missed for 3 months creates 3 encrypted rows once; running twice creates none; `end_date` respected; inactive rule skipped.
- [ ] **Step 2: Run**; expect FAIL.
- [ ] **Step 3: Implement**; disable the `pg_cron` `process_recurring_all` schedule in a migration step of Task 8.
- [ ] **Step 4: Run** `pnpm test`; expect PASS.
- [ ] **Step 5: Commit** `feat(worker): recurring transactions created with encrypted amounts`.

---

### Task 7: Backup, restore, export, AI insight

**Files:**
- Modify: `src/app/api/backup/route.ts`, `worker/jobs/restore-backup.ts`, `worker/jobs/export-report.ts`, `worker/jobs/ai-insight.ts`, `src/lib/export/*`
- Test: `worker/jobs/restore-backup.test.ts`

**Interfaces:**
- Consumes: Tasks 1, 2. Backup JSON keeps plain numbers (user-owned file, format unchanged); restore re-encrypts into new row ids with new AAD. Replaces SQL `restore_backup` amount handling (see migration 003).

- [ ] **Step 1: Write failing test**: export then restore for a fixture user gives identical balances; after restore no plaintext amount column is non-null.
- [ ] **Step 2: Run**; expect FAIL.
- [ ] **Step 3: Implement** decrypt on export, encrypt on restore; AI insight and export-report read through `decryptRows`.
- [ ] **Step 4: Run** tests; expect PASS.
- [ ] **Step 5: Commit** `feat: backup, restore and insights work on encrypted amounts`.

---

### Task 8: Backfill, drop plaintext, SQL tests, docs

**Files:**
- Create: `scripts/encrypt-existing-amounts.ts`, `supabase/migrations/20261105000028_drop_plain_amounts.sql`
- Modify: `supabase/tests/{rls,account-details,account-deletion}.test.sql`, `docs/PROJECT_STATUS.md`, `docs/SECURITY_PLAN.md`, `docs/SESSION_RESUME.md`, `package.json` (script `encrypt:backfill`)

**Interfaces:**
- Produces: `pnpm encrypt:backfill` (service-role, batches of 500, only rows where `amount_enc is null`, prints remaining count, exits non-zero if any row remains). Migration 028 refuses to run while any plaintext amount is non-null (`raise exception`), then drops plaintext columns, the 5 report functions, `create_transfer`, `process_recurring*`, and unschedules the cron job.

- [ ] **Step 1: Write failing SQL test** that migration 028 raises while a plaintext row exists and succeeds after backfill; update the RLS matrix for the new columns.
- [ ] **Step 2: Run** `pnpm test:sql`; expect FAIL.
- [ ] **Step 3: Implement** script and migration; update docs (what is encrypted, what stays plaintext, key backup rule: losing `DATA_ENCRYPTION_KEY` loses all amounts).
- [ ] **Step 4: Run** `pnpm seed:dev`, `pnpm encrypt:backfill`, `pnpm test`, `pnpm test:sql`, `pnpm lint`, `pnpm build`; expect all green.
- [ ] **Step 5: Browser check** with Playwright on `pnpm build && pnpm start`: dashboard, accounts, transactions, reports, transfers, recurring, backup/restore; then `select amount_enc from transactions limit 3` in psql shows only `v1.` blobs.
- [ ] **Step 6: Commit** `feat(security): drop plaintext money columns`.

---

## Self-review

- Spec coverage: DB-leak protection (Tasks 1, 2, 8), phase-wise scope (transactions, transfers, recurring, account balances here; the rest in Phase 2), everything that did arithmetic in SQL has a TypeScript home (Tasks 3 to 7).
- Types: `signedPaisa`, `decryptRows`, `encryptAmount`/`decryptAmount` names are the same across tasks.
- Not covered, on purpose: key rotation tooling (format is versioned for it), per-user keys (single master key is enough for the stated threat), Phase 2 tables.
- Honest limits: dates, categories, account ids, descriptions and notes remain readable in the DB; someone with both the DB and the server env can read everything.
