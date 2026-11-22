-- split lines with their own account (migration 036): split_account_ids, replace_transaction_splits, account delete,
-- foreign accounts refused, restore remaps the line account. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/split-accounts.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values
  ('7f600000-0000-0000-0000-000000000001', 'sa1@test.local'), ('7f600000-0000-0000-0000-000000000002', 'sa2@test.local');
set local role authenticated;
select pg_temp.as_user('7f600000-0000-0000-0000-000000000001');

insert into public.accounts (id, user_id, name, type, opening_balance_enc) values
  ('7f600000-0000-0000-0000-0000000000a1', '7f600000-0000-0000-0000-000000000001', 'Cash', 'cash', 'v1.x.y.z'),
  ('7f600000-0000-0000-0000-0000000000a2', '7f600000-0000-0000-0000-000000000001', 'bKash', 'mobile_wallet', 'v1.x.y.z');
insert into public.transactions (id, user_id, account_id, type, amount_enc, transaction_date) values
  ('7f600000-0000-0000-0000-0000000000b1', '7f600000-0000-0000-0000-000000000001', '7f600000-0000-0000-0000-0000000000a1', 'expense', 'v1.t.t.t', current_date);
select public.replace_transaction_splits('7f600000-0000-0000-0000-0000000000b1', jsonb_build_array(
  jsonb_build_object('id', '7f600000-0000-0000-0000-0000000000d1', 'category_id', null, 'account_id', '7f600000-0000-0000-0000-0000000000a1', 'amount_enc', 'v1.s.1.x', 'position', 0),
  jsonb_build_object('id', '7f600000-0000-0000-0000-0000000000d2', 'category_id', null, 'account_id', '7f600000-0000-0000-0000-0000000000a2', 'amount_enc', 'v1.s.2.x', 'position', 1)));

select pg_temp.check('lines keep their own account',
  (select count(*) = 2 and count(distinct account_id) = 2 from public.transaction_splits where transaction_id = '7f600000-0000-0000-0000-0000000000b1'));
select pg_temp.check('split_account_ids holds both accounts',
  (select cardinality(split_account_ids) = 2 and split_account_ids @> array['7f600000-0000-0000-0000-0000000000a1', '7f600000-0000-0000-0000-0000000000a2']::uuid[]
   from public.transactions where id = '7f600000-0000-0000-0000-0000000000b1'));

select pg_temp.check('a line on another user''s account is refused',
  pg_temp.denied($$ select public.replace_transaction_splits('7f600000-0000-0000-0000-0000000000b1', jsonb_build_array(
    jsonb_build_object('id', '7f600000-0000-0000-0000-0000000000d9', 'category_id', null, 'account_id', '7f600000-0000-0000-0000-0000000000ff', 'amount_enc', 'v1.s.9.x', 'position', 0))) $$));
select pg_temp.check('the refused save left the lines as they were',
  (select count(*) = 2 from public.transaction_splits where transaction_id = '7f600000-0000-0000-0000-0000000000b1'));

delete from public.accounts where id = '7f600000-0000-0000-0000-0000000000a2';
select pg_temp.check('deleting an account removes the split transactions that use it, with their lines',
  (select count(*) = 0 from public.transactions where id = '7f600000-0000-0000-0000-0000000000b1')
  and (select count(*) = 0 from public.transaction_splits));

select public.restore_backup(jsonb_build_object('app', 'pursemind', 'version', 1,
  'accounts', jsonb_build_array(
    jsonb_build_object('id', '7f600000-0000-0000-0000-0000000000a1', 'name', 'Cash', 'type', 'cash', 'opening_balance', 0),
    jsonb_build_object('id', '7f600000-0000-0000-0000-0000000000a2', 'name', 'bKash', 'type', 'mobile_wallet', 'opening_balance', 0)),
  'transactions', jsonb_build_array(jsonb_build_object('id', '7f600000-0000-0000-0000-0000000000f1', 'account_id', '7f600000-0000-0000-0000-0000000000a1', 'type', 'expense', 'amount', 5, 'transaction_date', current_date)),
  'transaction_splits', jsonb_build_array(
    jsonb_build_object('transaction_id', '7f600000-0000-0000-0000-0000000000f1', 'account_id', '7f600000-0000-0000-0000-0000000000a1', 'amount', 3, 'position', 0),
    jsonb_build_object('transaction_id', '7f600000-0000-0000-0000-0000000000f1', 'account_id', '7f600000-0000-0000-0000-0000000000a2', 'amount', 2, 'position', 1))));
select pg_temp.check('restore keeps both lines, each on a restored account (new ids, not the backup ids)',
  (select count(*) = 2 and count(distinct s.account_id) = 2
     and bool_and(s.account_id in (select a.id from public.accounts a))
     and bool_and(s.account_id not in ('7f600000-0000-0000-0000-0000000000a1', '7f600000-0000-0000-0000-0000000000a2'))
   from public.transaction_splits s));
select pg_temp.check('restore rebuilds split_account_ids',
  (select cardinality(split_account_ids) = 2 from public.transactions limit 1));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'split-accounts checks failed'; end if; end $$;
rollback;
