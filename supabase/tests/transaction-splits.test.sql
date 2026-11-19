-- transaction_splits (migration 035): category lines of one expense, the split_category_ids filter column kept by a
-- trigger, RLS, replace_transaction_splits, sealing and restore. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/transaction-splits.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create temp table counts (k text, n integer);
grant all on counts to public;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values
  ('7f500000-0000-0000-0000-000000000001', 'sp1@test.local'), ('7f500000-0000-0000-0000-000000000002', 'sp2@test.local');
set local role authenticated;
select pg_temp.as_user('7f500000-0000-0000-0000-000000000001');

insert into public.accounts (id, user_id, name, type, opening_balance_enc) values ('7f500000-0000-0000-0000-0000000000a1', '7f500000-0000-0000-0000-000000000001', 'A', 'cash', 'v1.x.y.z');
insert into public.categories (id, user_id, name, kind) values
  ('7f500000-0000-0000-0000-0000000000c1', '7f500000-0000-0000-0000-000000000001', 'Food', 'expense'),
  ('7f500000-0000-0000-0000-0000000000c2', '7f500000-0000-0000-0000-000000000001', 'Transport', 'expense');
insert into public.transactions (id, user_id, account_id, type, amount_enc, transaction_date) values
  ('7f500000-0000-0000-0000-0000000000b1', '7f500000-0000-0000-0000-000000000001', '7f500000-0000-0000-0000-0000000000a1', 'expense', 'v1.t.t.t', current_date);
insert into public.transaction_splits (id, user_id, transaction_id, category_id, amount_enc, position) values
  ('7f500000-0000-0000-0000-0000000000d1', '7f500000-0000-0000-0000-000000000001', '7f500000-0000-0000-0000-0000000000b1', '7f500000-0000-0000-0000-0000000000c1', 'v1.s.1.x', 0),
  ('7f500000-0000-0000-0000-0000000000d2', '7f500000-0000-0000-0000-000000000001', '7f500000-0000-0000-0000-0000000000b1', '7f500000-0000-0000-0000-0000000000c2', 'v1.s.2.x', 1);

select pg_temp.check('split_category_ids holds both line categories',
  (select split_category_ids @> array['7f500000-0000-0000-0000-0000000000c1', '7f500000-0000-0000-0000-0000000000c2']::uuid[] and cardinality(split_category_ids) = 2
   from public.transactions where id = '7f500000-0000-0000-0000-0000000000b1'));

insert into public.transactions (id, user_id, account_id, type, amount_enc, category_id, transaction_date) values
  ('7f500000-0000-0000-0000-0000000000b3', '7f500000-0000-0000-0000-000000000001', '7f500000-0000-0000-0000-0000000000a1', 'expense', 'v1.t.t.t', '7f500000-0000-0000-0000-0000000000c1', current_date);
select pg_temp.check('the category filter returns a split transaction once for either of its categories',
  (select count(*) = 1 from public.transactions where (category_id = '7f500000-0000-0000-0000-0000000000c1' or split_category_ids @> array['7f500000-0000-0000-0000-0000000000c1']::uuid[]) and id = '7f500000-0000-0000-0000-0000000000b1')
  and (select count(*) = 1 from public.transactions where (category_id = '7f500000-0000-0000-0000-0000000000c2' or split_category_ids @> array['7f500000-0000-0000-0000-0000000000c2']::uuid[]) and id = '7f500000-0000-0000-0000-0000000000b1'));
select pg_temp.check('the category filter returns split and single-category transactions together, each once',
  (select count(*) = 2 and count(distinct id) = 2 and bool_and(id in ('7f500000-0000-0000-0000-0000000000b1', '7f500000-0000-0000-0000-0000000000b3'))
   from public.transactions where category_id = '7f500000-0000-0000-0000-0000000000c1' or split_category_ids @> array['7f500000-0000-0000-0000-0000000000c1']::uuid[]));

delete from public.transaction_splits where id = '7f500000-0000-0000-0000-0000000000d2';
select pg_temp.check('deleting a line shrinks the array',
  (select split_category_ids = array['7f500000-0000-0000-0000-0000000000c1']::uuid[] from public.transactions where id = '7f500000-0000-0000-0000-0000000000b1'));

insert into public.transaction_splits (id, user_id, transaction_id, category_id, amount_enc, position) values
  ('7f500000-0000-0000-0000-0000000000d3', '7f500000-0000-0000-0000-000000000001', '7f500000-0000-0000-0000-0000000000b1', '7f500000-0000-0000-0000-0000000000c2', 'v1.s.3.x', 1);
delete from public.categories where id = '7f500000-0000-0000-0000-0000000000c2';
select pg_temp.check('a deleted category leaves its line with a null category',
  (select category_id is null from public.transaction_splits where id = '7f500000-0000-0000-0000-0000000000d3')
  and (select split_category_ids = array['7f500000-0000-0000-0000-0000000000c1']::uuid[] from public.transactions where id = '7f500000-0000-0000-0000-0000000000b1'));

select public.replace_transaction_splits('7f500000-0000-0000-0000-0000000000b1', jsonb_build_array(
  jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000d4', 'category_id', '7f500000-0000-0000-0000-0000000000c1', 'amount_enc', 'v1.r.1.x', 'position', 0),
  jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000d5', 'category_id', null, 'amount_enc', 'v1.r.2.x', 'position', 1)));
select pg_temp.check('replace_transaction_splits swaps the lines',
  (select count(*) = 2 and bool_and(id in ('7f500000-0000-0000-0000-0000000000d4', '7f500000-0000-0000-0000-0000000000d5')) from public.transaction_splits where transaction_id = '7f500000-0000-0000-0000-0000000000b1'));
select public.replace_transaction_splits('7f500000-0000-0000-0000-0000000000b1', '[]'::jsonb);
select pg_temp.check('an empty array removes the lines and clears the filter column',
  (select count(*) = 0 from public.transaction_splits)
  and (select split_category_ids = '{}' from public.transactions where id = '7f500000-0000-0000-0000-0000000000b1'));

select public.replace_transaction_splits('7f500000-0000-0000-0000-0000000000b1', jsonb_build_array(
  jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000d6', 'category_id', '7f500000-0000-0000-0000-0000000000c1', 'amount_enc', 'plain:3000', 'position', 0)));
insert into counts select 'seal_amounts seals a line marker', public.seal_amounts('transaction_splits', jsonb_build_array(jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000d6', 'enc', 'v1.sealed.x.y')));
select pg_temp.check('seal_amounts seals a line marker',
  (select n = 1 from counts where k = 'seal_amounts seals a line marker') and (select amount_enc = 'v1.sealed.x.y' from public.transaction_splits where id = '7f500000-0000-0000-0000-0000000000d6'));
insert into counts select 'sealed lines are never overwritten', public.seal_amounts('transaction_splits', jsonb_build_array(jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000d6', 'enc', 'v1.other.x.y')));
select pg_temp.check('sealed lines are never overwritten', (select n = 0 from counts where k = 'sealed lines are never overwritten'));

create temp table marks (v bigint);
grant all on marks to public;
insert into marks select ledger_version from public.profiles where id = '7f500000-0000-0000-0000-000000000001';
update public.transaction_splits set amount_enc = 'v1.new.x.y' where id = '7f500000-0000-0000-0000-0000000000d6';
select pg_temp.check('changing only a line amount bumps the ledger version',
  (select ledger_version > (select v from marks) from public.profiles where id = '7f500000-0000-0000-0000-000000000001'));

select pg_temp.as_user('7f500000-0000-0000-0000-000000000002');
select pg_temp.check('another user cannot see the lines', (select count(*) = 0 from public.transaction_splits));
select pg_temp.check('another user cannot add a line to the transaction', pg_temp.denied($$insert into public.transaction_splits (user_id, transaction_id, amount_enc, position) values ('7f500000-0000-0000-0000-000000000002', '7f500000-0000-0000-0000-0000000000b1', 'v1.z.z.z', 0)$$));

select pg_temp.as_user('7f500000-0000-0000-0000-000000000001');
select public.restore_backup(jsonb_build_object('app', 'pursemind', 'version', 1,
  'accounts', jsonb_build_array(jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000a9', 'name', 'R', 'type', 'cash', 'opening_balance', 0)),
  'categories', jsonb_build_array(jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000e1', 'name', 'Rent', 'kind', 'expense'),
                                  jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000e2', 'name', 'Bus', 'kind', 'expense')),
  'transactions', jsonb_build_array(
    jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000f1', 'account_id', '7f500000-0000-0000-0000-0000000000a9', 'type', 'expense', 'amount', 5, 'transaction_date', '2026-10-02'),
    jsonb_build_object('account_id', '7f500000-0000-0000-0000-0000000000a9', 'type', 'income', 'amount', 1, 'transaction_date', '2026-10-03')),
  'transaction_splits', jsonb_build_array(
    jsonb_build_object('transaction_id', '7f500000-0000-0000-0000-0000000000f1', 'category_id', '7f500000-0000-0000-0000-0000000000e1', 'amount', 3, 'position', 0),
    jsonb_build_object('transaction_id', '7f500000-0000-0000-0000-0000000000f1', 'category_id', '7f500000-0000-0000-0000-0000000000e2', 'amount', 2, 'position', 1),
    jsonb_build_object('transaction_id', '7f500000-0000-0000-0000-0000000000ff', 'category_id', '7f500000-0000-0000-0000-0000000000e2', 'amount', 9, 'position', 0))));
select pg_temp.check('restore writes the lines as markers under the remapped transaction',
  (select count(*) = 2 and bool_and(amount_enc in ('plain:300', 'plain:200')) from public.transaction_splits)
  and (select count(distinct transaction_id) = 1 from public.transaction_splits)
  and (select type = 'expense' from public.transactions t where t.id = (select transaction_id from public.transaction_splits limit 1)));
select pg_temp.check('restore rebuilds the filter column from the remapped categories',
  (select cardinality(split_category_ids) = 2 from public.transactions t where t.id = (select transaction_id from public.transaction_splits limit 1)));
select pg_temp.check('a line whose transaction is missing from the backup is skipped',
  (select count(*) = 2 from public.transaction_splits));

select pg_temp.as_user('7f500000-0000-0000-0000-000000000002');
insert into public.accounts (id, user_id, name, type, opening_balance_enc) values ('7f500000-0000-0000-0000-0000000000a2', '7f500000-0000-0000-0000-000000000002', 'B', 'cash', 'v1.x.y.z');
insert into public.transactions (id, user_id, account_id, type, amount_enc, transaction_date) values
  ('7f500000-0000-0000-0000-0000000000b2', '7f500000-0000-0000-0000-000000000002', '7f500000-0000-0000-0000-0000000000a2', 'expense', 'v1.t.t.t', current_date);
insert into public.transaction_splits (id, user_id, transaction_id, amount_enc, position) values
  ('7f500000-0000-0000-0000-0000000000d7', '7f500000-0000-0000-0000-000000000002', '7f500000-0000-0000-0000-0000000000b2', 'plain:100', 0);
reset role;
select pg_temp.check('a line marker alone puts the user on the worker list', '7f500000-0000-0000-0000-000000000002' in (select public.users_with_unsealed_amounts()));
set local role authenticated;
select pg_temp.as_user('7f500000-0000-0000-0000-000000000002');
select public.seal_amounts('transaction_splits', jsonb_build_array(jsonb_build_object('id', '7f500000-0000-0000-0000-0000000000d7', 'enc', 'v1.s.s.s')));
reset role;
select pg_temp.check('a sealed line takes the user off the worker list', '7f500000-0000-0000-0000-000000000002' not in (select public.users_with_unsealed_amounts()));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'transaction-splits checks failed'; end if; end $$;
rollback;
