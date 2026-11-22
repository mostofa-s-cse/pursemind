# Deploy: split lines with their own account (`feat/split-accounts`)

Migrations: `20261122000036_split_accounts.sql` (schema), `20261122000037_split_accounts_backfill.sql` (fills old lines).
Neither deletes data or changes an amount. Run them in this order, in one deploy, before the new app code goes live.

## Before

1. Take a backup of production (Supabase dashboard: Database, Backups, or point-in-time recovery is on). Note the time.
2. Extra safety copy of the only table that gets updated:
   `create table public.transaction_splits_bak_20261122 as table public.transaction_splits;`
   (drop it a week later.)
3. Record the numbers to compare afterwards:
   ```sql
   select count(*) as lines, count(*) filter (where account_id is null) as no_account from public.transaction_splits; -- no_account errors until 036 runs: skip this one before
   select count(*) from public.transactions;
   select count(*) from public.accounts;
   ```

## Apply

`supabase db push` (or the usual pipeline). 036 adds nullable `transaction_splits.account_id`, `transactions.split_account_ids`,
two functions and a trigger; 037 sets each NULL line account to its transaction's account.

## Check (all must hold)

```sql
select count(*) filter (where account_id is null) from public.transaction_splits;            -- 0
select count(*) from public.transaction_splits;                                                -- same as before
select count(*) from public.transactions;                                                      -- same as before
select count(*) from public.transaction_splits s join public.transactions t on t.id = s.transaction_id
  where s.account_id is distinct from t.account_id;                                           -- 0 (old lines only; new lines may differ)
```
Then in the app: account balances on /accounts must be identical to before the deploy (old split lines use the parent account,
so nothing moves).

## Rollback

The code reads old and new rows, so rolling the app back is enough for most problems. To undo the schema:
```sql
drop trigger accounts_delete_split_transactions on public.accounts;
drop function public.delete_split_transactions_of_account();
alter table public.transactions drop column split_account_ids;
alter table public.transaction_splits drop column account_id;
```
then recreate `replace_transaction_splits`, `sync_split_category_ids` and `restore_backup` from migration 035.
Only do this after rolling the app back, and only if no one saved a multi-account split (those lines would lose their account).

## Notes

- Deleting an account now also deletes split transactions that have a line on it (before this change such a line would have broken the total).
- The backfill touches each old line once and the trigger refreshes `split_account_ids`; fine at this size, run it off-peak if the table is large.
