# Split categories on an expense (design)

Date: 2026-11-19. Branch: `feat/split-categories`. Size: project. Status: approved by owner in chat.

## Intent

One expense often covers several categories (Food 300 + Transport 200 on one day). The owner wants one entry whose total is the sum of its category lines, filterable by category, and correct in every report.

## Goals

- An expense can carry 2 or more category lines (category + amount). Total = sum of lines.
- Category filter on the transaction list matches any line.
- Category totals everywhere (reports, dashboard donut, budgets, AI context, export) use the line amounts.
- Budgets: each line counts against its own category's budget.

## Non-goals

Income, transfers, recurring rules, debt repayments (stay single category / none). No backfill of old rows.

## Approaches

1. **Split lines table (chosen).** One transaction, child table `transaction_splits`. Balances, edit and delete stay in one place.
2. One transaction row per category joined by a group id. Reports unchanged but list, edit and delete get awkward and the balance logic sees many rows.
3. JSON column on the transaction. Cheapest migration, but amounts are encrypted and reports sum in app code over decrypted rows, so lines would need decrypting and parsing from JSON with no integrity binding. Rejected.

## Design

**Schema** (one migration): `transaction_splits(id, user_id, transaction_id, category_id, amount_enc, position)`. FK to `transactions` with cascade, composite FK to `categories (id, user_id)`, RLS own rows, index on `(transaction_id)` and `(category_id)`. `amount_enc` is sealed like other amounts (table, column, row id, user bound in as AAD). Add the table to `seal_amounts`, `users_with_unsealed_amounts`, `restore_backup`, the backup download and the restore schema. A plain `transactions.split_category_ids uuid[]` column, kept by a trigger on the lines table, makes the category filter one query (amounts are encrypted, categories are not).

**Rules:** a split transaction has `category_id = null` and at least 2 lines. A single-category expense keeps `category_id` and has no lines. `transactions.amount_enc` always equals the sum of its lines, so `accountBalances` is untouched. Line categories must be expense categories; no duplicate category within one transaction.

**Write path:** `saveTransaction` validates lines (zod: 2 to 20 lines, positive money, sum = total), then calls one SQL function that replaces the lines in a single statement transaction. Edit that goes back to one category deletes the lines.

**Read path:** `loadLedgerFrom` also loads splits and attaches `lines` to each `TxP`. `categoryTotals` expands a split transaction into its lines. Budgets, dashboard, reports, AI context call it already. List filter: `category_id = X` or `id in (transaction ids with a line in X)`. List query joins the lines for display.

**UI:** transaction form gets a "Split by category" switch (expense only). On: rows of category + amount, add/remove, live total; the single amount field becomes the read-only sum. List row shows the first category with a "+N" chip. Details dialog lists the lines. Report export category column reads "Food 300; Transport 200". Strings in both languages.

**Deploy:** 1 migration, no backfill, no downtime. Deploy guide `docs/deployment/feat-split-categories.md`.

**Tests:** `categoryTotals` with lines, budget usage per line, category filter, sum = total validation, seal and restore of the new table, backup round trip.

## Left to the builder

Chip and row layout details, exact error message keys, index names, the order of lines in the export.
