-- Encrypted money amounts, step 1 (see docs/superpowers/plans/2026-11-05-encrypt-amounts-phase1.md).
-- Each amount gets an `_enc` text column holding AES-256-GCM ciphertext written by the app (src/lib/money-crypto.ts).
-- Postgres can no longer add the amounts up, so the balance triggers go: an account's balance is now
-- opening balance + the signed sum of its transactions, worked out by the app on read.
-- The plaintext columns stay (nullable) until every row is backfilled; migration 028 drops them.


-- The old scheduler job called process_recurring_all(), which migration 030 drops. Remove it now, so it can neither keep
-- posting plaintext rows during the rollout nor fail every 10 minutes afterwards. The worker does this job now.
do $$
begin
  perform cron.unschedule('hisabai-recurring-tick');
exception when others then
  null; -- pg_cron not installed here, or the job was never scheduled
end $$;

alter table public.transactions
  add column amount_enc text,
  alter column amount drop not null;
alter table public.transactions drop constraint if exists transactions_amount_check;

alter table public.transfers
  add column amount_enc text,
  add column fee_enc text,
  alter column amount drop not null,
  alter column fee drop not null,
  alter column fee drop default;
alter table public.transfers
  drop constraint if exists transfers_amount_check,
  drop constraint if exists transfers_fee_check;

alter table public.recurring_transactions
  add column amount_enc text,
  alter column amount drop not null;
alter table public.recurring_transactions drop constraint if exists recurring_transactions_amount_check;

alter table public.accounts
  add column opening_balance_enc text,
  alter column opening_balance drop not null,
  alter column opening_balance drop default,
  alter column current_balance drop not null,
  alter column current_balance drop default;

drop trigger if exists transactions_balance on public.transactions;
drop function if exists public.apply_transaction_balance();
drop trigger if exists accounts_sync_opening on public.accounts;
drop function if exists public.accounts_sync_opening();

-- A row must carry its amount in one form or the other, never neither.
alter table public.transactions add constraint transactions_amount_present check (amount is not null or amount_enc is not null);
alter table public.transfers add constraint transfers_amount_present check (amount is not null or amount_enc is not null);
alter table public.recurring_transactions add constraint recurring_amount_present check (amount is not null or amount_enc is not null);
