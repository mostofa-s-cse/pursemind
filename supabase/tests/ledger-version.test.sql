-- profiles.ledger_version (migration 033): bumped once per statement whenever a user's transactions or accounts change,
-- so the app can keep their decrypted ledger in memory exactly as long as nothing changed. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/ledger-version.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;
create or replace function pg_temp.v(uid uuid) returns bigint language sql as $$ select ledger_version from public.profiles where id = uid $$;

insert into auth.users (id, email) values ('7e400000-0000-0000-0000-000000000001', 'lv1@test.local'), ('7e400000-0000-0000-0000-000000000002', 'lv2@test.local');
set local role authenticated;
select pg_temp.as_user('7e400000-0000-0000-0000-000000000001');

create temp table marks (k text, v bigint);
grant all on marks to public;
insert into marks select 'start', pg_temp.v('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('a new profile starts at version 0', (select v = 0 from marks where k = 'start'));

insert into public.accounts (id, user_id, name, type, opening_balance_enc) values ('7e400000-0000-0000-0000-0000000000a1', '7e400000-0000-0000-0000-000000000001', 'A', 'cash', 'v1.x.y.z');
insert into marks select 'after account', pg_temp.v('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('adding an account bumps the version', (select v = 1 from marks where k = 'after account'));

insert into public.transactions (user_id, account_id, type, amount_enc, transaction_date) select '7e400000-0000-0000-0000-000000000001', '7e400000-0000-0000-0000-0000000000a1', 'income', 'v1.a.b.c', current_date from generate_series(1, 5);
insert into marks select 'after five rows', pg_temp.v('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('five rows in one statement bump it once, not five times', (select v = 2 from marks where k = 'after five rows'));

update public.transactions set description = 'x' where account_id = '7e400000-0000-0000-0000-0000000000a1';
insert into marks select 'after update', pg_temp.v('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('updating rows bumps it (once for the statement)', (select v = 3 from marks where k = 'after update'));

update public.transactions set description = 'y' where false;
insert into marks select 'after empty update', pg_temp.v('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('a statement that changes nothing leaves it alone', (select v = 3 from marks where k = 'after empty update'));

delete from public.transactions where account_id = '7e400000-0000-0000-0000-0000000000a1';
insert into marks select 'after delete', pg_temp.v('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('deleting rows bumps it', (select v = 4 from marks where k = 'after delete'));

select pg_temp.check('another user is untouched by all of that', pg_temp.v('7e400000-0000-0000-0000-000000000002') is null);
reset role;
select pg_temp.check('(as the owner of the data) the other user is at 0', pg_temp.v('7e400000-0000-0000-0000-000000000002') = 0);

set local role authenticated;
select pg_temp.as_user('7e400000-0000-0000-0000-000000000001');
select pg_temp.check('a user cannot set their own version', pg_temp.denied($$update public.profiles set ledger_version = 0 where id = '7e400000-0000-0000-0000-000000000001'$$));
reset role;

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'ledger-version checks failed'; end if; end $$;
rollback;
