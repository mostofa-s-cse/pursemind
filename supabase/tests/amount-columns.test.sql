-- Encrypted amount columns (migrations 027 and 031): money is stored only as ciphertext, no plaintext money column is
-- left, nothing in the database adds amounts up, and a row with no amount at all is refused. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/amount-columns.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values ('7e000000-0000-0000-0000-000000000001', 'enc@test.local');
set local role authenticated;
select pg_temp.as_user('7e000000-0000-0000-0000-000000000001');

insert into public.accounts (id, user_id, name, type, opening_balance_enc)
values ('7e000000-0000-0000-0000-0000000000a1', '7e000000-0000-0000-0000-000000000001', 'Enc', 'cash', 'v1.x.y.z');
select pg_temp.check('an account is created with an encrypted opening balance',
  (select opening_balance_enc = 'v1.x.y.z' from public.accounts where name = 'Enc'));
select pg_temp.check('no plaintext money column is left in the four tables',
  (select count(*) = 0 from information_schema.columns
    where table_schema = 'public' and (table_name, column_name) in
      (('transactions', 'amount'), ('transactions', 'signed_amount'), ('transfers', 'amount'), ('transfers', 'fee'),
       ('recurring_transactions', 'amount'), ('accounts', 'opening_balance'), ('accounts', 'current_balance'))));
select pg_temp.check('the SQL that added up or copied amounts is gone',
  (select count(*) = 0 from pg_proc where pronamespace = 'public'::regnamespace and proname in
    ('category_totals', 'cashflow', 'account_totals', 'account_balance_history', 'net_worth_by_month', 'create_transfer', 'process_recurring', 'process_recurring_for', 'process_recurring_all')));

select pg_temp.check('a transaction can carry only ciphertext',
  not pg_temp.denied($$insert into public.transactions (user_id, account_id, type, amount_enc)
    values ('7e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-0000000000a1', 'income', 'v1.a.b.c')$$));
select pg_temp.check('a transaction with no amount at all is refused',
  pg_temp.denied($$insert into public.transactions (user_id, account_id, type)
    values ('7e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-0000000000a1', 'income')$$));
insert into public.accounts (id, user_id, name, type, opening_balance_enc)
values ('7e000000-0000-0000-0000-0000000000a2', '7e000000-0000-0000-0000-000000000001', 'Enc2', 'cash', 'v1.x.y.z');
select pg_temp.check('a transfer can carry only ciphertext, and one with no amount is refused',
  not pg_temp.denied($$insert into public.transfers (user_id, from_account_id, to_account_id, amount_enc, fee_enc)
    values ('7e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-0000000000a1', '7e000000-0000-0000-0000-0000000000a2', 'v1.a.b.c', 'v1.d.e.f')$$)
  and pg_temp.denied($$insert into public.transfers (user_id, from_account_id, to_account_id)
    values ('7e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-0000000000a1', '7e000000-0000-0000-0000-0000000000a2')$$));
select pg_temp.check('a recurring rule can carry only ciphertext, and one with no amount is refused',
  not pg_temp.denied($$insert into public.recurring_transactions (user_id, account_id, type, amount_enc, description, frequency)
    values ('7e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-0000000000a1', 'expense', 'v1.a.b.c', 'rent', 'monthly')$$)
  and pg_temp.denied($$insert into public.recurring_transactions (user_id, account_id, type, description, frequency)
    values ('7e000000-0000-0000-0000-000000000001', '7e000000-0000-0000-0000-0000000000a1', 'expense', 'rent', 'monthly')$$));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'amount-columns checks failed'; end if; end $$;
rollback;
