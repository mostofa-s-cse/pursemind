-- create_transfer_rows (migration 030): a transfer and its legs are written in one transaction, a retry with the same
-- request id changes nothing, and a failure leaves no half transfer behind. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/create-transfer-rows.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values ('7e100000-0000-0000-0000-000000000001', 'tr1@test.local'), ('7e100000-0000-0000-0000-000000000002', 'tr2@test.local');
insert into public.accounts (id, user_id, name, type, opening_balance_enc) values
  ('7e100000-0000-0000-0000-0000000000a1', '7e100000-0000-0000-0000-000000000001', 'A', 'cash', 'v1.x.y.z'),
  ('7e100000-0000-0000-0000-0000000000a2', '7e100000-0000-0000-0000-000000000001', 'B', 'cash', 'v1.x.y.z'),
  ('7e100000-0000-0000-0000-0000000000b1', '7e100000-0000-0000-0000-000000000002', 'Other', 'cash', 'v1.x.y.z');
set local role authenticated;
select pg_temp.as_user('7e100000-0000-0000-0000-000000000001');

create or replace function pg_temp.transfer_json(req uuid, to_acc uuid) returns jsonb language sql as $$
  select jsonb_build_object('id', '7e100000-0000-0000-0000-0000000000f1', 'user_id', '7e100000-0000-0000-0000-000000000001',
    'from_account_id', '7e100000-0000-0000-0000-0000000000a1', 'to_account_id', to_acc, 'amount_enc', 'v1.a.a.a', 'fee_enc', 'v1.b.b.b',
    'transfer_date', '2026-11-05', 'description', 'rent', 'client_request_id', req) $$;
create or replace function pg_temp.legs_json(to_acc uuid) returns jsonb language sql as $$
  select jsonb_build_array(
    jsonb_build_object('id', '7e100000-0000-0000-0000-0000000001c1', 'user_id', '7e100000-0000-0000-0000-000000000001', 'account_id', '7e100000-0000-0000-0000-0000000000a1', 'type', 'transfer', 'amount_enc', 'v1.c.c.c', 'is_outflow', true, 'transaction_date', '2026-11-05', 'transfer_id', '7e100000-0000-0000-0000-0000000000f1'),
    jsonb_build_object('id', '7e100000-0000-0000-0000-0000000001c2', 'user_id', '7e100000-0000-0000-0000-000000000001', 'account_id', to_acc, 'type', 'transfer', 'amount_enc', 'v1.d.d.d', 'is_outflow', false, 'transaction_date', '2026-11-05', 'transfer_id', '7e100000-0000-0000-0000-0000000000f1')) $$;

select public.create_transfer_rows(pg_temp.transfer_json('7e100000-0000-0000-0000-0000000000e1', '7e100000-0000-0000-0000-0000000000a2'), pg_temp.legs_json('7e100000-0000-0000-0000-0000000000a2'));
select pg_temp.check('the transfer and both legs are written',
  (select count(*) = 1 from public.transfers) and (select count(*) = 2 from public.transactions where transfer_id is not null)
  and (select bool_and(amount_enc like 'v1.%') from public.transactions));
select pg_temp.check('the same request again returns the same transfer and adds nothing',
  public.create_transfer_rows(pg_temp.transfer_json('7e100000-0000-0000-0000-0000000000e1', '7e100000-0000-0000-0000-0000000000a2'), pg_temp.legs_json('7e100000-0000-0000-0000-0000000000a2')) = '7e100000-0000-0000-0000-0000000000f1'
  and (select count(*) = 1 from public.transfers) and (select count(*) = 2 from public.transactions));

-- a failing leg (another user's account) must not leave the transfer behind
delete from public.transfers where true;
select pg_temp.check('a bad leg rolls the whole transfer back',
  pg_temp.denied($$select public.create_transfer_rows(
      pg_temp.transfer_json('7e100000-0000-0000-0000-0000000000e2', '7e100000-0000-0000-0000-0000000000a2'),
      pg_temp.legs_json('7e100000-0000-0000-0000-0000000000b1'))$$)
  and (select count(*) = 0 from public.transfers) and (select count(*) = 0 from public.transactions));

select pg_temp.as_user('7e100000-0000-0000-0000-000000000002');
select pg_temp.check('another user cannot write a transfer for the first user',
  pg_temp.denied($$select public.create_transfer_rows(
      pg_temp.transfer_json('7e100000-0000-0000-0000-0000000000e3', '7e100000-0000-0000-0000-0000000000a2'),
      pg_temp.legs_json('7e100000-0000-0000-0000-0000000000a2'))$$));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'create-transfer-rows checks failed'; end if; end $$;
rollback;
