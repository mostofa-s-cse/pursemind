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

## Env keys

None.

## Workers and scheduler

No changes.

## Before deploying

Apply all migrations (through `20261119000035`) before running `pnpm encrypt:backfill`: the seal job reads `transaction_splits` and fails with "Could not find the table 'public.transaction_splits' in the schema cache" on a database that has not applied 035.

## Deploy steps

1. `supabase db push` (linked hosted project). Adds `transaction_splits`, `transactions.split_category_ids`, the sync trigger, `replace_transaction_splits`, and new versions of `seal_amounts`, `users_with_unsealed_amounts` and `restore_backup`. No backfill.
2. Deploy the web app from `main` on Vercel (migration first: the code reads the new table).

## Verify after deploy

1. Create an expense split across two categories (for example Food 300, Transport 200): total 500, both lines show.
2. Filter the transactions list by each of the two categories: the expense appears once each time.
3. Reports page, dashboard category donut and budgets page show each category's line amount, not the total.
4. Download a backup and confirm `transaction_splits` is in the file.
5. Export a report: the category cell reads `Food 300; Transport 200`.
6. Known, not part of this branch: backups for users with more than 1000 transactions are truncated by the API row cap.

## Rollback

Safe only while no split expense exists (dropping the table loses split lines and leaves those expenses with no category).

1. `drop trigger transaction_splits_sync_ids on public.transaction_splits;`
2. `drop function public.sync_split_category_ids();`
3. `drop function public.replace_transaction_splits(uuid, jsonb);`
4. `drop table public.transaction_splits;`
5. `alter table public.transactions drop column split_category_ids;`
6. Restore `restore_backup` and `users_with_unsealed_amounts` from `20261105000029_seal_markers.sql`, and `seal_amounts` from `20261105000031_drop_plain_amounts.sql`.
7. Redeploy the previous web build.
