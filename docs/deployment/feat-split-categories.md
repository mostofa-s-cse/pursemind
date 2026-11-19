# Deploy guide: split categories

| Item | Value |
|---|---|
| Branch | `feat/split-categories` |
| PR | |
| Downtime | none |
| Migrations | 1: `20261119000035_transaction_splits.sql` |

## Deploy log

| Environment | Date | Deployed by | Commit | Result |
|---|---|---|---|---|
| | | | | |

## Before deploying

1. Back up the hosted database: a recent Supabase backup must exist, and take your own `pg_dump` (or `supabase db dump --db-url "$PGURL" -f prod.sql`) and keep it somewhere safe. It may hold plaintext amounts: treat it like the database (see `docs/ENCRYPTION_ROLLOUT.md` section 1).
2. Check that migrations `20261028000001` through `20261111000034` are already applied: `supabase migration list --db-url "$PGURL"`. If 027 to 031 are pending, follow `docs/ENCRYPTION_ROLLOUT.md` first and only then this guide: `db push` applies every pending migration, and 031 irreversibly drops the plaintext amount columns.
3. Apply all migrations (through `20261119000035`) before running `pnpm encrypt:backfill`: the seal job reads `transaction_splits` and fails with "Could not find the table 'public.transaction_splits' in the schema cache" on a database that has not applied 035.

`$PGURL` is the Session pooler URL of the hosted project.

## Env keys

None.

## Deploy steps

1. `supabase db push --db-url "$PGURL" --yes` (Session pooler URL, as in `docs/ENCRYPTION_ROLLOUT.md` step 3). Adds `transaction_splits`, `transactions.split_category_ids`, the sync trigger, `replace_transaction_splits`, and new versions of `seal_amounts`, `users_with_unsealed_amounts` and `restore_backup`. No backfill.
2. Deploy the web app from `main` on Vercel (migration first: the code reads the new table).

## Workers and scheduler

No changes.

## Verify after deploy

1. Create an expense split across two categories (for example Food 300, Transport 200): total 500, both lines show.
2. Filter the transactions list by each of the two categories: the expense appears once each time.
3. Reports page, dashboard category donut and budgets page show each category's line amount, not the total.
4. Download a backup and confirm `transaction_splits` is in the file.
5. Export a report: the category cell reads `Food 300; Transport 200`.

Known issue (pre-existing API row cap, not part of this branch): backups for users with more than 1000 transactions are truncated.

## Rollback

Safe only while no split expense exists (dropping the table loses split lines and leaves those expenses with no category).

1. `drop trigger transaction_splits_sync_ids on public.transaction_splits;`
2. `drop function public.sync_split_category_ids();`
3. `drop function public.replace_transaction_splits(uuid, jsonb);`
4. `drop table public.transaction_splits;`
5. `alter table public.transactions drop column split_category_ids;`
6. `alter table public.transactions drop constraint transactions_id_user_key;`
7. Restore `restore_backup` and `users_with_unsealed_amounts` from `20261105000029_seal_markers.sql`, and `seal_amounts` from `20261105000031_drop_plain_amounts.sql`.
8. `supabase migration repair 20261119000035 --status reverted --db-url "$PGURL"` (otherwise a later `db push` skips 035 while the app expects the table).
9. Redeploy the previous web build.
