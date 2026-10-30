-- Admin roles: nobody can promote themselves, only admins use admin_* functions, support is read-only,
-- every role change is logged, and a suspended admin loses their powers. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/admin.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
-- true when the statement raises, false when it succeeds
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
  ('11000000-0000-0000-0000-000000000001', 'u1@test.local'),
  ('22000000-0000-0000-0000-000000000002', 'u2@test.local');
update public.profiles set role = 'admin' where id in ('a0000000-0000-0000-0000-00000000ad01', 'a0000000-0000-0000-0000-00000000ad02');
update public.profiles set role = 'support' where id = '50000000-0000-0000-0000-000000000501';

select pg_temp.check('new users default to role user', (select role = 'user' from public.profiles where id = '11000000-0000-0000-0000-000000000001'));

-- regular user ------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');

select pg_temp.check('user cannot promote themselves', pg_temp.denied($$update public.profiles set role = 'admin' where id = '11000000-0000-0000-0000-000000000001'$$));
select pg_temp.check('user cannot clear or set suspension', pg_temp.denied($$update public.profiles set suspended_at = now() where id = '11000000-0000-0000-0000-000000000001'$$));
select pg_temp.check('user cannot delete their profile row', pg_temp.denied($$delete from public.profiles where id = '11000000-0000-0000-0000-000000000001'$$));
select pg_temp.check('user cannot insert a profile row', pg_temp.denied($$insert into public.profiles (id, role) values (gen_random_uuid(), 'admin')$$));
select pg_temp.check('user can still edit ordinary profile fields', not pg_temp.denied($$update public.profiles set full_name = 'Renamed', locale = 'bn' where id = '11000000-0000-0000-0000-000000000001'$$));
select pg_temp.check('user can read their own role', (select role = 'user' from public.profiles where id = '11000000-0000-0000-0000-000000000001'));
select pg_temp.check('is_admin and is_support are false for a user', not public.is_admin() and not public.is_support());
select pg_temp.check('user cannot call admin_set_role', pg_temp.denied($$select public.admin_set_role('22000000-0000-0000-0000-000000000002', 'admin')$$));
select pg_temp.check('user cannot call admin_overview', pg_temp.denied($$select public.admin_overview()$$));
select pg_temp.check('user cannot call the internal audit writer', pg_temp.denied($$select public.admin_audit('forged')$$));
select pg_temp.check('user sees no admin audit rows', (select count(*) = 0 from public.admin_audit_log));
select pg_temp.check('user cannot write the admin audit log', pg_temp.denied($$insert into public.admin_audit_log (action) values ('forged')$$));

-- the guard trigger still holds if a grant is ever widened by mistake
reset role;
grant update (role) on public.profiles to authenticated;
set local role authenticated;
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');
select pg_temp.check('guard trigger blocks role changes even with a column grant', pg_temp.denied($$update public.profiles set role = 'admin' where id = '11000000-0000-0000-0000-000000000001'$$));
reset role;
revoke update (role) on public.profiles from authenticated;

-- support ------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('50000000-0000-0000-0000-000000000501');
select pg_temp.check('support is support but not admin', public.is_support() and not public.is_admin());
select pg_temp.check('support can read the overview', (public.admin_overview() ->> 'users_total')::int >= 5);
select pg_temp.check('support cannot change roles', pg_temp.denied($$select public.admin_set_role('22000000-0000-0000-0000-000000000002', 'support')$$));

-- admin --------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('admin is admin and support', public.is_admin() and public.is_support());
select pg_temp.check('admin can change another user''s role', not pg_temp.denied($$select public.admin_set_role('22000000-0000-0000-0000-000000000002', 'support', '203.0.113.9')$$));
select pg_temp.check('admin cannot read other users'' profile rows directly (admin sees metadata through functions only)', (select count(*) = 1 from public.profiles));
reset role;
select pg_temp.check('the role actually changed', (select role = 'support' from public.profiles where id = '22000000-0000-0000-0000-000000000002'));
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('the change was logged with actor, target, old and new role',
  (select count(*) = 1 from public.admin_audit_log
    where action = 'role_changed' and actor_id = 'a0000000-0000-0000-0000-00000000ad01' and target_user_id = '22000000-0000-0000-0000-000000000002'
      and meta = '{"from": "user", "to": "support"}' and ip = '203.0.113.9'));
select pg_temp.check('admin cannot change their own role', pg_temp.denied($$select public.admin_set_role('a0000000-0000-0000-0000-00000000ad01', 'user')$$));
select pg_temp.check('an unknown role is rejected', pg_temp.denied($$select public.admin_set_role('22000000-0000-0000-0000-000000000002', 'root')$$));
select pg_temp.check('an unknown user is rejected', pg_temp.denied($$select public.admin_set_role(gen_random_uuid(), 'user')$$));
select pg_temp.check('setting the same role logs nothing new', not pg_temp.denied($$select public.admin_set_role('22000000-0000-0000-0000-000000000002', 'support')$$)
  and (select count(*) = 1 from public.admin_audit_log where action = 'role_changed' and target_user_id = '22000000-0000-0000-0000-000000000002'));
select pg_temp.check('admin cannot edit or delete audit rows', pg_temp.denied($$update public.admin_audit_log set action = 'x'$$) and pg_temp.denied($$delete from public.admin_audit_log$$));
select pg_temp.check('admin cannot read a user''s financial rows through RLS', (select count(*) = 0 from public.accounts where user_id <> 'a0000000-0000-0000-0000-00000000ad01'));
select pg_temp.check('overview carries counts only', (select bool_and(jsonb_typeof(value) = 'number') from jsonb_each(public.admin_overview())));

-- demoted and suspended ----------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad02');
select pg_temp.check('a second admin can demote the first', not pg_temp.denied($$select public.admin_set_role('a0000000-0000-0000-0000-00000000ad01', 'user')$$));
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('a demoted admin loses admin powers immediately', not public.is_admin() and pg_temp.denied($$select public.admin_set_role('11000000-0000-0000-0000-000000000001', 'support')$$));

reset role;
update public.profiles set suspended_at = now(), suspended_reason = 'test' where id = 'a0000000-0000-0000-0000-00000000ad02';
set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad02');
select pg_temp.check('a suspended admin loses admin powers', not public.is_admin() and not public.is_support());

-- bootstrap function (service role only) -----------------------------------
set local role authenticated;
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');
select pg_temp.check('a user cannot call the bootstrap function', pg_temp.denied($$select public.admin_grant_cli('u1@test.local', 'admin')$$));
reset role;
set local role service_role;
select pg_temp.check('the service role can grant a role by email and it is logged',
  not pg_temp.denied($$select public.admin_grant_cli('U1@test.local', 'support')$$));
select pg_temp.check('bootstrap rejects unknown emails and roles',
  pg_temp.denied($$select public.admin_grant_cli('nobody@test.local', 'admin')$$) and pg_temp.denied($$select public.admin_grant_cli('u1@test.local', 'root')$$));
reset role;
select pg_temp.check('bootstrap changed the role and wrote a CLI audit row',
  (select role = 'support' from public.profiles where id = '11000000-0000-0000-0000-000000000001')
  and (select count(*) = 1 from public.admin_audit_log where action = 'role_changed_cli' and actor_id is null and target_user_id = '11000000-0000-0000-0000-000000000001' and meta = '{"from": "user", "to": "support"}'));

-- anon ---------------------------------------------------------------------
reset role;
set local role anon;
select pg_temp.check('anon cannot call is_admin, admin_set_role or admin_overview',
  pg_temp.denied($$select public.is_admin()$$) and pg_temp.denied($$select public.admin_overview()$$)
  and pg_temp.denied($$select public.admin_set_role(gen_random_uuid(), 'admin')$$)
  and pg_temp.denied($$select public.admin_grant_cli('u2@test.local', 'admin')$$));
reset role;

-- two-step sign-in at the database (migration 020) -----------------------------------------
-- A fresh admin: the ones above were demoted or suspended by earlier checks.
insert into auth.users (id, email) values ('a0000000-0000-0000-0000-00000000ad09', 'mfa-admin@test.local');
update public.profiles set role = 'admin' where id = 'a0000000-0000-0000-0000-00000000ad09';
set local role authenticated;
select pg_temp.as_user_aal1('a0000000-0000-0000-0000-00000000ad09');
select pg_temp.check('an admin with a password-only (aal1) session is not admin to the database',
  not public.is_admin() and not public.is_support());
select pg_temp.check('a password-only admin session cannot call admin functions or read the admin audit log',
  pg_temp.denied($$select public.admin_overview()$$) and (select count(*) = 0 from public.admin_audit_log));
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad09');
select pg_temp.check('the same admin after two-step sign-in (aal2) is admin again', public.is_admin());
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'admin tests failed'; end if; end $$;
rollback;
