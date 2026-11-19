# Split Categories Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One expense can carry 2 to 20 category lines whose amounts add up to the total; the list filter, every category total, budgets and the export honor the lines.

**Architecture:** New child table `transaction_splits` with encrypted line amounts. `transactions.amount_enc` stays the total, so balances do not change. A split transaction has `category_id = null`. Reports already run in app code over decrypted rows, so `TxP` gains `lines` and `categoryTotals` expands them. A trigger keeps `transactions.split_category_ids` for the filter.

**Tech Stack:** Next.js (read `node_modules/next/dist/docs/` before app code, per AGENTS.md), Supabase/Postgres migrations, zod, react-hook-form, `node --test` via `pnpm test`.

**Spec:** `docs/superpowers/specs/2026-11-19-split-categories-design.md`

## Global Constraints

- Work on branch `feat/split-categories`, commits as the owner only, no Claude trailers.
- Expense only. Income, transfers, recurring, debt repayments stay as they are.
- A split transaction: `category_id = null`, 2 to 20 lines, no duplicate category, every line category has `kind = 'expense'`, sum of lines = `amount`. A single-category expense keeps `category_id` and has no lines.
- Line amounts are sealed like other amounts: `sealAmount("transaction_splits", "amount_enc", lineId, userId, amount)` (`src/lib/money-crypto.ts`); the line id exists before insert.
- Readers throw on a marker or undecryptable value; never show 0.
- No inline code comments except the rare allowed kind (global rule). All user text in both languages.
- Targeted tests while working; full `pnpm test` and `pnpm lint` once at the end.
- Do not run `supabase db reset`. Apply with `supabase migration up --local`.

## Review Focus

- Editing a split expense back to one category: lines deleted, `category_id` set, filter still right (Task 3 test).
- Deleting a category that a line uses: line keeps its amount, shows as uncategorized, totals unchanged (Task 1 SQL test, Task 2 test).
- Restore of a backup containing splits: lines point at the new transaction ids and get sealed (Task 1 + Task 2).
- Amounts like 0.1 + 0.2 must equal 0.30 (compare in paisa, Task 3 test).
- Category filter on a split transaction shows the whole transaction once, not once per line (Task 3 test).

---

### Task 1: Database

**Files:**
- Create: `supabase/migrations/20261119000035_transaction_splits.sql`
- Modify: `src/types/database.ts` (regenerate)
- Test: `supabase/tests/` SQL test following the existing `scripts/run-sql-tests.sh` pattern (copy the closest existing file)

**Interfaces:**
- Produces: table `public.transaction_splits(id uuid pk, user_id, transaction_id, category_id uuid null, amount_enc text not null, position smallint not null)`; column `transactions.split_category_ids uuid[] not null default '{}'`; function `public.replace_transaction_splits(p_transaction_id uuid, p_lines jsonb) returns void` taking `[{id, category_id, amount_enc, position}]`; `seal_amounts('transaction_splits', [{id, enc}])`; `users_with_unsealed_amounts()` includes the table; `restore_backup` reads `p -> 'transaction_splits'` (rows `{transaction_id, category_id, amount, position}`) and `p -> 'transactions'` rows may carry `id`.

- [x] **Step 1: Write the SQL test**: insert a user, account, two expense categories, a transaction and two lines; assert `split_category_ids` holds both category ids; delete one line, assert the array shrinks; delete a category, assert the line survives with null category and the array no longer matches it; assert another user cannot select the lines (RLS).
- [x] **Step 2: Run `pnpm test:sql`**, expect FAIL (table missing).
- [x] **Step 3: Write the migration.** Table with FK `(transaction_id, user_id)` to `transactions` on delete cascade (needs a unique `(id, user_id)` on transactions; check the init migration, transfers use the same pattern), composite FK `(category_id, user_id)` to `categories` `on delete set null (category_id)`, RLS own rows for select/insert/update/delete, indexes on `transaction_id`, a GIN index on `transactions.split_category_ids`. Row trigger after insert/update/delete on the lines table recomputes the parent's `split_category_ids` (array of non-null category ids). Ledger-version triggers on `transactions` fire from that update, which is wanted.
- [x] **Step 4: `replace_transaction_splits`**: security invoker, deletes the parent's lines then inserts `p_lines`; empty array just deletes.
- [x] **Step 5: Replace `seal_amounts`, `users_with_unsealed_amounts` and `restore_backup`** with `create or replace`, copying the versions in `20261105000031_drop_plain_amounts.sql` (seal) and `20261105000029_seal_markers.sql` (the other two) and adding the new table. In restore: build `v_tx` (old id to `gen_random_uuid()`) for transactions that have an `id`, insert those transactions with the mapped id, insert lines with `'plain:' || round(amount * 100)::bigint` and the mapped `transaction_id`, skip lines whose transaction is unmapped, and add `'transaction_splits'` to the size-check array.
- [x] **Step 6: `supabase migration up --local`, regenerate `src/types/database.ts`** with `supabase gen types typescript --local`. Run `pnpm test:sql`, expect PASS.
- [x] **Step 7: Commit** `feat(db): transaction_splits table, category filter column, restore support`.

### Task 2: Seal, backup, restore schema

**Files:**
- Modify: `src/lib/data/seal-markers.ts:9-14` (add `{ table: "transaction_splits", col: "amount_enc" }`), `src/lib/data/backup-export.ts`, `src/app/api/backup/route.ts:10-13`, `src/lib/schemas/api.ts:65-69`
- Test: `src/lib/data/backup-export.test.ts`, `src/lib/data/seal-markers.test.ts`

**Interfaces:**
- Consumes: Task 1 table and `seal_amounts` branch.
- Produces: `toBackupRow("transaction_splits", row)` returns `{id, transaction_id, category_id, position, amount}` with `amount` in rupees and no `amount_enc`/`user_id`; `toBackupRow("transactions", row)` drops `split_category_ids`. Restore schema accepts optional `id` on `transactions` rows and a `transaction_splits` array of `{transaction_id: uuid, category_id: nullableUuid, amount: money, position: int}`.

- [x] **Step 1: Tests**: `toBackupRow` for a split line decrypts to rupees (`2.5` for 250 paisa) and omits `amount_enc`; for a transaction omits `split_category_ids`; seal-markers test that a marker row in `transaction_splits` is sealed.
- [x] **Step 2: Run** `node --import tsx --test src/lib/data/backup-export.test.ts src/lib/data/seal-markers.test.ts`, expect FAIL.
- [x] **Step 3: Implement** the four edits above; `transaction_splits` joins the backup `TABLES` after `transactions`.
- [x] **Step 4: Run the same command**, expect PASS. Commit `feat(backup): include transaction splits`.

### Task 3: Write path and list filter

**Files:**
- Modify: `src/features/transactions/schemas.ts`, `src/features/transactions/actions.ts:23-70`, `src/lib/data/transactions.ts:25-40` (select, filter), `src/lib/data/row-mappers.ts` (`plainTransaction`)
- Test: `src/features/transactions/schemas.test.ts` (create), `src/lib/data/row-mappers.test.ts`

**Interfaces:**
- Produces: `transactionSchema` gains `splits: z.array(z.object({ categoryId: z.uuid(), amount: moneyInput })).min(2).max(20).optional()` with refinements: only when `type === "expense"`, categories unique, sum in paisa (`Math.round(a * 100)`) equals `Math.round(amount * 100)`. `TransactionWithRefs` gains `splits: { id: string; category_id: string | null; amount: number; category: { id, name, name_bn, color, icon } | null }[]` (empty for non-split), ordered by `position`.

- [x] **Step 1: Schema tests**: valid 300 + 200 = 500; `0.1 + 0.2` vs total `0.3` passes; mismatch fails on `splits`; duplicate category fails; one line fails; income with splits fails.
- [x] **Step 2: Run** `node --import tsx --test src/features/transactions/schemas.test.ts`, expect FAIL, then implement the schema, expect PASS.
- [x] **Step 3: `saveTransaction`**: when `splits` present, set `category_id: null`, validate every line category is `kind = 'expense'` (one `in` query), seal each line with a fresh uuid, write the transaction as today, then call `rpc("replace_transaction_splits", ...)`. If the rpc fails on a new transaction, delete the row just inserted and return `errors.generic`. When `splits` is absent on an edit, call the rpc with `[]`. A retry (23505 on `client_request_id`) returns success without touching lines.
- [x] **Step 4: Read path**: `TX_SELECT` embeds `splits:transaction_splits(id,user_id,category_id,amount_enc,position,category:categories!transaction_splits_category_id_user_id_fkey(id,name,name_bn,color,icon))`; `plainTransaction` decrypts each line (AAD table `transaction_splits`) into `amount` rupees and sorts by `position`. Row-mapper test: a transaction with two sealed lines maps to two rupee amounts in order.
- [x] **Step 5: Filter**: in `filtered()` replace the category `eq` with `q.or(\`category_id.eq.${id},split_category_ids.cs.{${id}}\`)`. Add a test or SQL-level check that a split transaction with lines in X and Y appears once when filtering X. Commit `feat(transactions): save and read split categories`.

### Task 4: Totals, budgets, AI

**Files:**
- Modify: `src/lib/data/aggregates.ts:8-43` (`TxP`, `categoryTotals`), `src/lib/data/ledger-core.ts:55-75`
- Test: `src/lib/data/aggregates.test.ts`, `src/lib/data/ledger-core.test.ts`, `src/lib/data/dashboard-insights.test.ts` only if its fixtures break

**Interfaces:**
- Produces: `TxP.lines?: { category_id: string | null; paisa: number }[]`. `categoryTotals` counts a split transaction once per line, using the line's `paisa`, and counts `count` once per line.

- [x] **Step 1: Tests**: an expense of 500 with lines Food 300 and Transport 200 gives Food 300 and Transport 200 and no `null` bucket; a line whose category was deleted lands in the `null` bucket with its amount; non-split transactions are unchanged; budget usage in `src/lib/data/budgets.ts` is covered through `categoryTotals`, add one assertion there if a budget test exists.
- [x] **Step 2: Run** `node --import tsx --test src/lib/data/aggregates.test.ts`, expect FAIL; implement; expect PASS.
- [x] **Step 3: `loadLedgerFrom`** also reads `transaction_splits` (`allRowsParallel`, `id,user_id,transaction_id,category_id,amount_enc`), decrypts with `decryptAmount(..., amountAad("transaction_splits", "amount_enc", r.id, r.user_id))`, and attaches `lines` to the parent `TxP`. Extend the ledger-core test with a split row. Check `ledger-cache.ts` serializes `lines` (JSON round trip) and bumps with `ledger_version`.
- [x] **Step 4: Commit** `feat(reports): category totals honor split lines`.

### Task 5: Form, list, details

**Files:**
- Modify: `src/features/transactions/transaction-form-body.tsx:200-230`, `src/features/transactions/transaction-form.tsx`, `src/features/transactions/transaction-row.tsx`, `src/features/transactions/transaction-details.tsx`, locale files (grep `transactions.category` for both languages)

**Interfaces:**
- Consumes: `transactionSchema.splits`, `TransactionWithRefs.splits`.

- [x] **Step 1: Form**: for `type === "expense"` show a "Split by category" switch. On: the single category field is replaced by rows of category select + amount with add (max 20) and remove (min 2); the main amount field becomes read-only showing the live sum (use `useFieldArray`; the submitted `amount` equals the sum in paisa). Off: current behavior; turning it off on an edit clears `splits`. Editing a split transaction opens with the switch on and its lines. Category options exclude categories already used in another row.
- [x] **Step 2: List row**: show the first line's category and a `+N` chip; details dialog lists every line with category and amount.
- [x] **Step 3: Strings** for the switch, add-row button, remove, "split total", "+N" in both languages.
- [x] **Step 4: Browser check** (Playwright MCP against `pnpm build && pnpm start`, user `iqbal@test.com`): create an expense split Food 300 + Transport 200, see total 500 and both chips, filter by Food and by Transport (one row each time), open the report page and the dashboard donut, edit back to one category. No destructive actions on existing data. Commit `feat(transactions): split an expense across categories`.

### Task 6: Report export, docs, deploy guide

**Files:**
- Modify: `src/lib/data/report-data.ts:31` (select and category column), `docs/PROJECT_STATUS.md`
- Create: `docs/deployment/feat-split-categories.md`

- [x] **Step 1: Export test then code**: a split transaction's category cell reads `Food 300; Transport 200` (amounts formatted as the export formats others); non-split rows unchanged. Test file next to `report-data.ts` following the existing export tests.
- [x] **Step 2: Deploy guide** per the global deploy-guide rule: 1 migration, no backfill, no downtime, no env keys, verify list, rollback (drop trigger, table, column; only safe while no split exists).
- [x] **Step 3: `docs/PROJECT_STATUS.md`**: add a "Split categories" section (table, rules, trap: restore needs transaction ids in the file, filter uses `split_category_ids`), tick this plan's boxes.
- [x] **Step 4: Final**: `pnpm lint` and `pnpm test`, report any failure by name. Commit `docs: split categories status and deploy guide`.

## Self-review notes

Spec coverage: schema (T1), seal/backup/restore (T1-2), write path (T3), read path and filter (T3-4), budgets/dashboard/AI via `categoryTotals` (T4), UI (T5), export, deploy guide, tests (T6). Shortcut: the transaction write and `replace_transaction_splits` are two calls, not one transaction; a failed second call on a new row deletes it, on an edit the user retries.
