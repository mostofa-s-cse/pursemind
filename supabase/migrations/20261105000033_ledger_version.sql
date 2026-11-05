-- A per-user counter that goes up whenever one of their transactions or accounts changes. Balances and reports need the
-- user's whole decrypted ledger (Postgres cannot add up ciphertext), which is slow to fetch and decrypt on every page
-- view. The app keeps a user's decrypted ledger in memory and reuses it for exactly as long as this number is unchanged.
-- It is bumped once per statement (not per row), so a 500-row import costs one update, and only for the users affected.
alter table public.profiles add column ledger_version bigint not null default 0;
-- Not part of the column grants (migrations 013 and 021): a user can read it but never write it.

create or replace function public.bump_ledger_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.profiles set ledger_version = ledger_version + 1 where id in (select user_id from new_rows);
  elsif tg_op = 'DELETE' then
    update public.profiles set ledger_version = ledger_version + 1 where id in (select user_id from old_rows);
  else
    update public.profiles set ledger_version = ledger_version + 1
     where id in (select user_id from new_rows union select user_id from old_rows);
  end if;
  return null;
end;
$$;
revoke execute on function public.bump_ledger_version() from public, anon, authenticated;

create trigger transactions_ledger_ins after insert on public.transactions referencing new table as new_rows for each statement execute function public.bump_ledger_version();
create trigger transactions_ledger_upd after update on public.transactions referencing new table as new_rows old table as old_rows for each statement execute function public.bump_ledger_version();
create trigger transactions_ledger_del after delete on public.transactions referencing old table as old_rows for each statement execute function public.bump_ledger_version();

create trigger accounts_ledger_ins after insert on public.accounts referencing new table as new_rows for each statement execute function public.bump_ledger_version();
create trigger accounts_ledger_upd after update on public.accounts referencing new table as new_rows old table as old_rows for each statement execute function public.bump_ledger_version();
create trigger accounts_ledger_del after delete on public.accounts referencing old table as old_rows for each statement execute function public.bump_ledger_version();
