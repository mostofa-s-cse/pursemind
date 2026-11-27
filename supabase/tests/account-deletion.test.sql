-- Deleting an auth user must cascade through every table when done by the auth server's own database role
-- (supabase_auth_admin), not just as postgres. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U supabase_admin -d postgres -v ON_ERROR_STOP=1 -q < supabase/tests/account-deletion.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;

insert into auth.users (id, email) values ('dddddddd-0000-0000-0000-00000000000d', 'del@test.local'), ('eeeeeeee-0000-0000-0000-00000000000e', 'keep@test.local');
insert into public.accounts (id, user_id, name, type, opening_balance_enc) values
  ('d0000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-00000000000d', 'A', 'bank', 'v1.a.a.a'),
  ('d0000000-0000-0000-0000-000000000002', 'dddddddd-0000-0000-0000-00000000000d', 'B', 'cash', 'v1.b.b.b'),
  ('e0000000-0000-0000-0000-000000000001', 'eeeeeeee-0000-0000-0000-00000000000e', 'Keep', 'bank', 'v1.keep.k.k');
insert into public.transactions (user_id, account_id, type, amount_enc) values
  ('dddddddd-0000-0000-0000-00000000000d', 'd0000000-0000-0000-0000-000000000001', 'expense', 'v1.t.1.1'),
  ('dddddddd-0000-0000-0000-00000000000d', 'd0000000-0000-0000-0000-000000000001', 'income', 'v1.t.2.2'),
  ('eeeeeeee-0000-0000-0000-00000000000e', 'e0000000-0000-0000-0000-000000000001', 'expense', 'v1.t.3.3');
select public.write_audit('login') from (select set_config('request.jwt.claim.sub', 'dddddddd-0000-0000-0000-00000000000d', true)) s;
insert into public.savings_goals (id, user_id, name, target_amount) values ('d1000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-00000000000d', 'G', 500);
insert into public.goal_contributions (user_id, goal_id, amount, kind) values ('dddddddd-0000-0000-0000-00000000000d', 'd1000000-0000-0000-0000-000000000001', 100, 'deposit');
insert into public.debts (id, user_id, person_name, direction, principal) values ('d2000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-00000000000d', 'P', 'lent', 100);
insert into public.jobs (user_id, type) values ('dddddddd-0000-0000-0000-00000000000d', 'notifications.sync');
insert into public.note_folders (id, user_id, name) values ('d3000000-0000-0000-0000-000000000001', 'dddddddd-0000-0000-0000-00000000000d', 'F');
insert into public.notes (user_id, folder_id, title_enc, body_enc) values ('dddddddd-0000-0000-0000-00000000000d', 'd3000000-0000-0000-0000-000000000001', 'v1.a.b.c', 'v1.d.e.f');
insert into public.todos (user_id, title) values ('dddddddd-0000-0000-0000-00000000000d', 'T');

-- this is what the auth server does when an admin deletes a user
set local role supabase_auth_admin;
delete from auth.users where id = 'dddddddd-0000-0000-0000-00000000000d';
reset role;

select pg_temp.check('user is gone', (select count(*) = 0 from auth.users where id = 'dddddddd-0000-0000-0000-00000000000d'));
select pg_temp.check('profile, accounts, transactions are gone', (select (select count(*) from public.profiles where id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.accounts where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.transactions where user_id = 'dddddddd-0000-0000-0000-00000000000d') = 0));
select pg_temp.check('goals, contributions, debts, jobs, audit trail are gone', (select (select count(*) from public.savings_goals where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.goal_contributions where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.debts where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.jobs where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.audit_log where user_id = 'dddddddd-0000-0000-0000-00000000000d') = 0));
select pg_temp.check('notes, folders and todos are gone', (select (select count(*) from public.notes where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.note_folders where user_id = 'dddddddd-0000-0000-0000-00000000000d') + (select count(*) from public.todos where user_id = 'dddddddd-0000-0000-0000-00000000000d') = 0));
select pg_temp.check('another user''s data and transactions are untouched', (select count(*) = 1 and bool_and(opening_balance_enc = 'v1.keep.k.k') from public.accounts where user_id = 'eeeeeeee-0000-0000-0000-00000000000e') and (select count(*) = 1 from public.transactions where user_id = 'eeeeeeee-0000-0000-0000-00000000000e'));
select pg_temp.check('the other user still has their transaction', (select count(*) = 1 from public.transactions where user_id = 'eeeeeeee-0000-0000-0000-00000000000e'));

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'account deletion tests failed'; end if; end $$;
rollback;
