-- Optional bank and card details on accounts (migration 024): the columns accept sensible values only, never a full
-- card number, and survive a backup restore. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/account-details.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values ('7f000000-0000-0000-0000-000000000001', 'bank@test.local');

set local role authenticated;
select pg_temp.as_user('7f000000-0000-0000-0000-000000000001');
select pg_temp.check('a bank account takes all the optional details',
  not pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, bank_name, account_number, account_holder, branch_name, bank_address, card_last4, card_expiry, card_type)
    values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'City', 'bank', 'City Bank', '2704331217111', 'MD. MOSTOFA SHAHID', 'PALLABI BRANCH', 'MIRPUR', '4344', '09/29', 'visa')$$));
select pg_temp.check('an account without any of them is still fine',
  not pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'Plain', 'cash')$$));
select pg_temp.check('the card number takes 12 to 19 digits; the short form takes exactly 4',
  not pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_number, card_last4) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'full', 'bank', '34344343344344', '4344')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_last4) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '34344343344344')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_number) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '1234')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_number) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '1234 5678 9012 3456')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_number) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '12345678901234567890')$$));
select pg_temp.check('expiry must be MM/YY with a real month, card type from the list, account number sane',
  pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_expiry) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '13/29')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_expiry) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '9/2029')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, card_type) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', 'diners')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, account_number) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '12')$$)
  and pg_temp.denied($$insert into public.accounts (user_id, opening_balance_enc, name, type, account_number) values ('7f000000-0000-0000-0000-000000000001', 'v1.x.y.z', 'x', 'bank', '12;drop table x')$$));

select public.restore_backup(jsonb_build_object('app', 'hisabai', 'version', 1, 'accounts', jsonb_build_array(jsonb_build_object(
  'id', gen_random_uuid(), 'name', 'Restored', 'type', 'bank', 'opening_balance', 10, 'bank_name', 'City Bank', 'account_number', '2704331217111',
  'card_last4', '4344', 'card_number', '34344343344344', 'card_expiry', '09/29', 'card_type', 'visa'))));
select pg_temp.check('a restore brings the bank and card details back',
  (select count(*) = 1 and bool_and(bank_name = 'City Bank' and account_number = '2704331217111' and card_last4 = '4344' and card_number = '34344343344344' and card_expiry = '09/29' and card_type = 'visa')
     from public.accounts where name = 'Restored'));

reset role;
select name as "check", case when ok then 'PASS' else 'FAIL' end as result from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'account details tests failed'; end if; end $$;
rollback;
