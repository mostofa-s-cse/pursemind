-- Encrypted amounts, last step (see docs/superpowers/plans/2026-11-05-encrypt-amounts-phase1.md).
-- Drops every plaintext money column of the money-movement tables and the SQL that read them. Refuses to run while
-- any row still has no ciphertext or still holds a 'plain:' marker: run `pnpm encrypt:backfill` first.
do $$
begin
  if exists (select 1 from public.transactions where amount_enc is null or amount_enc like 'plain:%')
     or exists (select 1 from public.transfers where amount_enc is null or fee_enc is null or amount_enc like 'plain:%' or fee_enc like 'plain:%')
     or exists (select 1 from public.recurring_transactions where amount_enc is null or amount_enc like 'plain:%')
     or exists (select 1 from public.accounts where opening_balance_enc is null or opening_balance_enc like 'plain:%') then
    raise exception 'some amounts are not encrypted yet: run pnpm encrypt:backfill, then apply this migration again';
  end if;
end $$;

-- SQL that added amounts up or copied them: the app does this now (src/lib/data/aggregates.ts, src/lib/recurring).
drop function if exists public.category_totals(date, date, text, uuid);
drop function if exists public.cashflow(date, date, text, uuid);
drop function if exists public.account_totals(date, date);
drop function if exists public.account_balance_history(uuid, date, date);
drop function if exists public.net_worth_by_month(integer);
drop function if exists public.create_transfer(uuid, uuid, numeric, numeric, date, text, uuid);
drop function if exists public.process_recurring(date);
drop function if exists public.process_recurring_for(uuid, date);
drop function if exists public.process_recurring_all(date);
drop function if exists public.mark_plain_amounts();

-- The covering index existed for those aggregates and names two of the columns.
drop index if exists public.transactions_user_date_cover_idx;

alter table public.transactions drop constraint if exists transactions_amount_present;
alter table public.transactions drop column signed_amount, drop column amount, alter column amount_enc set not null;

alter table public.transfers drop constraint if exists transfers_amount_present;
alter table public.transfers drop column amount, drop column fee, alter column amount_enc set not null, alter column fee_enc set not null;

alter table public.recurring_transactions drop constraint if exists recurring_amount_present;
alter table public.recurring_transactions drop column amount, alter column amount_enc set not null;

alter table public.accounts drop column opening_balance, drop column current_balance, alter column opening_balance_enc set not null;

-- Same function as in 029, without the plaintext columns it used to clear.
create or replace function public.seal_amounts(p_table text, p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare n integer;
begin
  if p_table = 'transactions' then
    update public.transactions t set amount_enc = x.enc
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text) where t.id = x.id and t.amount_enc like 'plain:%';
  elsif p_table = 'accounts' then
    update public.accounts t set opening_balance_enc = x.enc
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text) where t.id = x.id and t.opening_balance_enc like 'plain:%';
  elsif p_table = 'recurring_transactions' then
    update public.recurring_transactions t set amount_enc = x.enc
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text) where t.id = x.id and t.amount_enc like 'plain:%';
  elsif p_table = 'transfers' then
    update public.transfers t set amount_enc = x.enc, fee_enc = x.enc2
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text, enc2 text) where t.id = x.id and t.amount_enc like 'plain:%';
  else
    raise exception 'unknown table';
  end if;
  get diagnostics n = row_count;
  return n;
end;
$$;
