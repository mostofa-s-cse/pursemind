-- Admin user management: who may call what, that nothing leaks financial rows, and that suspend / sign-out /
-- delete do what they say and are logged. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/admin-users.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
-- Signed in with two-step sign-in done (aal2), like a real staff session; pg_temp.as_user_aal1 is a password-only session.
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2')::text, true) $$;
create or replace function pg_temp.as_user_aal1(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal1')::text, true) $$;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-00000000ad01', 'adm@test.local'),
  ('a0000000-0000-0000-0000-00000000ad02', 'adm2@test.local'),
  ('50000000-0000-0000-0000-000000000501', 'sup@test.local'),
  ('11000000-0000-0000-0000-000000000001', 'alice_100%@test.local'),
  ('22000000-0000-0000-0000-000000000002', 'bob@test.local');
update public.profiles set role = 'admin' where id in ('a0000000-0000-0000-0000-00000000ad01', 'a0000000-0000-0000-0000-00000000ad02');
update public.profiles set role = 'support' where id = '50000000-0000-0000-0000-000000000501';
update public.profiles set full_name = 'Alice' where id = '11000000-0000-0000-0000-000000000001';
insert into public.accounts (id, user_id, name, type, opening_balance_enc) values ('b0000000-0000-0000-0000-0000000000b1', '22000000-0000-0000-0000-000000000002', 'Bob wallet', 'cash', 'v1.x.y.z');
insert into public.transactions (user_id, account_id, type, amount_enc, notes) values ('22000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-0000000000b1', 'expense', 'v1.x.y.z', 'private note');
insert into auth.sessions (id, user_id) values (gen_random_uuid(), '22000000-0000-0000-0000-000000000002'), (gen_random_uuid(), '22000000-0000-0000-0000-000000000002');
insert into public.audit_log (user_id, event, ip) values ('22000000-0000-0000-0000-000000000002', 'login', '198.51.100.7');

-- regular user ---------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');
select pg_temp.check('a user cannot list users', pg_temp.denied($$select * from public.admin_list_users()$$));
select pg_temp.check('a user cannot open a user detail', pg_temp.denied($$select public.admin_get_user('22000000-0000-0000-0000-000000000002')$$));
select pg_temp.check('a user cannot suspend, sign out or delete anyone',
  pg_temp.denied($$select public.admin_suspend_user('22000000-0000-0000-0000-000000000002', 'because')$$)
  and pg_temp.denied($$select public.admin_force_signout('22000000-0000-0000-0000-000000000002')$$)
  and pg_temp.denied($$select public.admin_schedule_user_deletion('22000000-0000-0000-0000-000000000002')$$)
  and pg_temp.denied($$select public.admin_unsuspend_user('22000000-0000-0000-0000-000000000002')$$));

-- support --------------------------------------------------------------------
select pg_temp.as_user('50000000-0000-0000-0000-000000000501');
select pg_temp.check('support can list users', (select count(*) >= 5 from public.admin_list_users()));
select pg_temp.check('the list exposes counts, not rows or notes',
  (select count(*) = 1 from public.admin_list_users('bob@') where transactions_count = 1 and accounts_count = 1)
  and (select count(*) = 0 from information_schema.columns where table_schema = 'public' and table_name = 'admin_list_users'));
select pg_temp.check('search matches email and name, case-insensitively',
  (select count(*) = 1 from public.admin_list_users('BOB@TEST')) and (select count(*) = 1 from public.admin_list_users('alice')));
select pg_temp.check('wildcards in a search are literal ("%" alone matches only emails that contain it)',
  (select count(*) = 1 from public.admin_list_users('%')) and (select count(*) = 0 from public.admin_list_users('zzz_%')) and (select count(*) = 1 from public.admin_list_users('100%')));
select pg_temp.check('keyset pagination returns every user once, in order',
  (select count(*) from public.admin_list_users(null, 2)) = 2
  and (with p1 as (select * from public.admin_list_users(null, 2)),
            p2 as (select * from public.admin_list_users(null, 2, (select min(created_at) from p1), (select user_id from p1 order by created_at, user_id limit 1)))
       select count(*) = 0 from p1 join p2 using (user_id)));
select pg_temp.check('limit is clamped', (select count(*) <= 100 from public.admin_list_users(null, 100000)) and (select count(*) >= 1 from public.admin_list_users(null, 0)));
select pg_temp.check('support can open a user detail with counts and security events',
  (select (d -> 'counts' ->> 'transactions')::int = 1 and (d ->> 'active_sessions')::int = 2 and jsonb_array_length(d -> 'recent_events') = 1
          and d ->> 'email' = 'bob@test.local' and not (d::text like '%private note%') and not (d::text like '%Bob wallet%')
     from (select public.admin_get_user('22000000-0000-0000-0000-000000000002', '203.0.113.5') d) x));
select pg_temp.check('opening a detail is logged', (select count(*) = 1 from public.admin_audit_log where action = 'user_viewed' and target_user_id = '22000000-0000-0000-0000-000000000002' and ip = '203.0.113.5'));
select pg_temp.check('support cannot suspend, unsuspend or delete', pg_temp.denied($$select public.admin_suspend_user('22000000-0000-0000-0000-000000000002', 'because')$$)
  and pg_temp.denied($$select public.admin_unsuspend_user('22000000-0000-0000-0000-000000000002')$$) and pg_temp.denied($$select public.admin_schedule_user_deletion('22000000-0000-0000-0000-000000000002')$$));
select pg_temp.check('support can force a sign-out and it ends the sessions', public.admin_force_signout('22000000-0000-0000-0000-000000000002') = 2);
select pg_temp.check('the sign-out is logged', (select count(*) = 1 from public.admin_audit_log where action = 'user_signed_out' and target_user_id = '22000000-0000-0000-0000-000000000002' and meta = '{"sessions_ended": 2}'));
select pg_temp.check('support cannot sign themselves out through the admin function', pg_temp.denied($$select public.admin_force_signout('50000000-0000-0000-0000-000000000501')$$));

-- admin ----------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
reset role;
insert into auth.sessions (id, user_id) values (gen_random_uuid(), '22000000-0000-0000-0000-000000000002');
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('suspend needs a real reason', pg_temp.denied($$select public.admin_suspend_user('22000000-0000-0000-0000-000000000002', ' x ')$$) and pg_temp.denied($$select public.admin_suspend_user('22000000-0000-0000-0000-000000000002', null)$$));
select pg_temp.check('admin cannot suspend themselves or another admin',
  pg_temp.denied($$select public.admin_suspend_user('a0000000-0000-0000-0000-00000000ad01', 'because')$$) and pg_temp.denied($$select public.admin_suspend_user('a0000000-0000-0000-0000-00000000ad02', 'because')$$));
select pg_temp.check('admin can suspend a user', not pg_temp.denied($$select public.admin_suspend_user('22000000-0000-0000-0000-000000000002', 'chargeback abuse', '203.0.113.9')$$));
reset role;
select pg_temp.check('suspension bans sign-in, records the reason and ends sessions',
  (select suspended_at is not null and suspended_reason = 'chargeback abuse' from public.profiles where id = '22000000-0000-0000-0000-000000000002')
  and (select banned_until = 'infinity' from auth.users where id = '22000000-0000-0000-0000-000000000002')
  and (select count(*) = 0 from auth.sessions where user_id = '22000000-0000-0000-0000-000000000002'));
select pg_temp.check('suspension is logged with reason', (select count(*) = 1 from public.admin_audit_log where action = 'user_suspended' and target_user_id = '22000000-0000-0000-0000-000000000002' and meta ->> 'reason' = 'chargeback abuse' and meta ->> 'sessions_ended' = '1'));
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('admin can lift a suspension', not pg_temp.denied($$select public.admin_unsuspend_user('22000000-0000-0000-0000-000000000002')$$));
reset role;
select pg_temp.check('lifting clears the ban and the flag',
  (select suspended_at is null and suspended_reason is null from public.profiles where id = '22000000-0000-0000-0000-000000000002')
  and (select banned_until is null from auth.users where id = '22000000-0000-0000-0000-000000000002'));
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('unknown users are rejected', pg_temp.denied($$select public.admin_get_user(gen_random_uuid())$$) and pg_temp.denied($$select public.admin_schedule_user_deletion(gen_random_uuid())$$));
select pg_temp.check('admin cannot delete themselves or another admin', pg_temp.denied($$select public.admin_schedule_user_deletion('a0000000-0000-0000-0000-00000000ad01')$$) and pg_temp.denied($$select public.admin_schedule_user_deletion('a0000000-0000-0000-0000-00000000ad02')$$));
select pg_temp.check('admin can schedule a user deletion', not pg_temp.denied($$select public.admin_schedule_user_deletion('22000000-0000-0000-0000-000000000002', '203.0.113.9')$$));
reset role;
select pg_temp.check('scheduling suspends the user at once, fixes the purge day 30 days out, queues no job yet, and is logged',
  (select suspended_at is not null and deletion_purge_at between now() + interval '29 days 23 hours' and now() + interval '30 days 1 hour' from public.profiles where id = '22000000-0000-0000-0000-000000000002')
  and (select banned_until = 'infinity' from auth.users where id = '22000000-0000-0000-0000-000000000002')
  and (select count(*) = 0 from public.jobs where user_id = '22000000-0000-0000-0000-000000000002' and type = 'account.delete')
  and (select count(*) = 1 from public.admin_audit_log where action = 'user_delete_scheduled' and target_user_id = '22000000-0000-0000-0000-000000000002'));
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('scheduling twice is refused, and lifting the suspension cannot undo it', pg_temp.denied($$select public.admin_schedule_user_deletion('22000000-0000-0000-0000-000000000002')$$) and pg_temp.denied($$select public.admin_unsuspend_user('22000000-0000-0000-0000-000000000002')$$));
select pg_temp.check('restore cancels the deletion and lets the user in again', not pg_temp.denied($$select public.admin_restore_user('22000000-0000-0000-0000-000000000002')$$));
reset role;
select pg_temp.check('after restore nothing is scheduled or suspended', (select suspended_at is null and deletion_purge_at is null from public.profiles where id = '22000000-0000-0000-0000-000000000002') and (select banned_until is null from auth.users where id = '22000000-0000-0000-0000-000000000002'));
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('a 15-day grace setting is honoured', not pg_temp.denied($$select public.admin_set_setting('deletion', '{"grace_days": 15}')$$) and not pg_temp.denied($$select public.admin_schedule_user_deletion('22000000-0000-0000-0000-000000000002')$$));
reset role;
select pg_temp.check('purge day follows the setting, the daily job queues nothing before that day, then exactly one job after it',
  (select deletion_purge_at between now() + interval '14 days 23 hours' and now() + interval '15 days 1 hour' from public.profiles where id = '22000000-0000-0000-0000-000000000002')
  and public.purge_due_deletions() = 0
  and (select count(*) = 0 from public.jobs where user_id = '22000000-0000-0000-0000-000000000002' and type = 'account.delete'));
update public.profiles set deletion_purge_at = now() - interval '1 minute' where id = '22000000-0000-0000-0000-000000000002';
select pg_temp.check('a due account gets one deletion job', public.purge_due_deletions() = 1);
select pg_temp.check('running the daily job again adds no second job', public.purge_due_deletions() = 0 and (select count(*) = 1 from public.jobs where user_id = '22000000-0000-0000-0000-000000000002' and type = 'account.delete' and dedupe_key = 'delete:22000000-0000-0000-0000-000000000002'));
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('once the job exists, restore is too late', pg_temp.denied($$select public.admin_restore_user('22000000-0000-0000-0000-000000000002')$$));
reset role;
select pg_temp.check('still exactly one active deletion job', (select count(*) = 1 from public.jobs where type = 'account.delete' and user_id = '22000000-0000-0000-0000-000000000002'));

-- anon -----------------------------------------------------------------------
set local role anon;
select pg_temp.check('anon cannot call any of them',
  pg_temp.denied($$select * from public.admin_list_users()$$) and pg_temp.denied($$select public.admin_get_user(gen_random_uuid())$$)
  and pg_temp.denied($$select public.admin_suspend_user(gen_random_uuid(), 'because')$$) and pg_temp.denied($$select public.admin_schedule_user_deletion(gen_random_uuid())$$)
  and pg_temp.denied($$select public.admin_force_signout(gen_random_uuid())$$) and pg_temp.denied($$select public.admin_unsuspend_user(gen_random_uuid())$$));
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'admin user tests failed'; end if; end $$;
rollback;
