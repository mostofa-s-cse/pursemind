-- Platform settings: admin-only writes, validation, public reads that never leak the lists, and sign-up rules
-- that hold at the database even when the web app is bypassed. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/admin-settings.test.sql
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
  ('50000000-0000-0000-0000-000000000501', 'sup@test.local'),
  ('11000000-0000-0000-0000-000000000001', 'u1@test.local');
update public.profiles set role = 'admin' where id = 'a0000000-0000-0000-0000-00000000ad01';
update public.profiles set role = 'support' where id = '50000000-0000-0000-0000-000000000501';
delete from public.app_settings; -- start from a known state, rolled back at the end

-- The auth server inserts as supabase_auth_admin, which cannot execute signup_check(); the trigger must be a definer.
select pg_temp.check('sign-up guard runs as its owner, not as the auth server role (migration 016)',
  (select prosecdef from pg_proc where oid = 'public.guard_signup()'::regprocedure));
select pg_temp.check('with no settings, sign-ups are open and nothing is blocked', public.signup_check('anyone@anywhere.test') = 'ok' and public.public_settings() ->> 'signup_mode' = 'open');

-- regular user and support -------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');
select pg_temp.check('a user cannot read the settings table', (select count(*) = 0 from public.app_settings));
select pg_temp.check('a user cannot write settings or call the admin functions',
  pg_temp.denied($$insert into public.app_settings (key, value) values ('features', '{}')$$)
  and pg_temp.denied($$select public.admin_set_setting('features', '{"ai": false}')$$)
  and pg_temp.denied($$select public.admin_get_settings()$$));
select pg_temp.as_user('50000000-0000-0000-0000-000000000501');
select pg_temp.check('support cannot read or change settings', pg_temp.denied($$select public.admin_get_settings()$$) and pg_temp.denied($$select public.admin_set_setting('features', '{"ai": false}')$$));

-- admin ----------------------------------------------------------------------------
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('admin can change a setting', not pg_temp.denied($$select public.admin_set_setting('features', '{"ai": false, "export": true}', '203.0.113.9')$$));
select pg_temp.check('admin can read it back with who and when', (select (s -> 'features' -> 'value' ->> 'ai') = 'false' and (s -> 'features' ->> 'updated_by') = 'a0000000-0000-0000-0000-00000000ad01' from (select public.admin_get_settings() s) x));
select pg_temp.check('the change is logged with before and after', (select count(*) = 1 from public.admin_audit_log where action = 'setting_changed' and meta ->> 'key' = 'features' and meta -> 'to' ->> 'ai' = 'false' and ip = '203.0.113.9'));
select pg_temp.check('bad keys and values are rejected',
  pg_temp.denied($$select public.admin_set_setting('nope', '{}')$$) and pg_temp.denied($$select public.admin_set_setting('features', '[]')$$)
  and pg_temp.denied($$select public.admin_set_setting('features', 'null')$$) and pg_temp.denied($$select public.admin_set_setting('features', null)$$)
  and pg_temp.denied($$select public.admin_set_setting('announcement', jsonb_build_object('text', repeat('x', 5000)))$$));
select pg_temp.check('sign-up policy validation',
  pg_temp.denied($$select public.admin_set_setting('signup_policy', '{"mode": "weird"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('signup_policy', '{"mode": "domains", "domains": []}')$$)
  and pg_temp.denied($$select public.admin_set_setting('signup_policy', '{"mode": "domains"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('signup_policy', '{"mode": "domains", "domains": ["Corp.Test"]}')$$)
  and pg_temp.denied($$select public.admin_set_setting('signup_policy', '{"mode": "domains", "domains": "corp.test"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('signup_policy', '{"mode": "domains", "domains": [1]}')$$));
select public.admin_set_setting('rate_limits', '{"write_per_min": 200, "export_per_hour": 5}');
-- Separate statement: a stable function (public_settings) would not see the write made in the same statement.
select pg_temp.check('rate limits: in-range whole numbers are accepted and read back through public_settings',
  (select (public.public_settings() -> 'rate_limits' ->> 'write_per_min') = '200' and (public.public_settings() -> 'rate_limits' ->> 'export_per_hour') = '5'));
select pg_temp.check('rate limits: out of range, fractional, non-numeric, and unknown (sign-in, MFA) tiers are rejected',
  pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"write_per_min": 0}')$$)
  and pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"write_per_min": 100000}')$$)
  and pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"export_per_hour": 1.5}')$$)
  and pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"export_per_hour": "5"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"restore_per_hour": 51}')$$)
  and pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"auth": 1000}')$$)
  and pg_temp.denied($$select public.admin_set_setting('rate_limits', '{"mfa": 600}')$$));
select pg_temp.check('blocklist validation',
  pg_temp.denied($$select public.admin_set_setting('blocklist', '{"emails": ["Bad@X.test"]}')$$) and pg_temp.denied($$select public.admin_set_setting('blocklist', '{"emails": "x"}')$$));

-- sign-up rules ---------------------------------------------------------------------
select public.admin_set_setting('signup_policy', '{"mode": "closed"}');
reset role;
select pg_temp.check('closed: the check says so and the database refuses new users', public.signup_check('new@corp.test') = 'closed'
  and pg_temp.denied($$insert into auth.users (id, email) values (gen_random_uuid(), 'new@corp.test')$$));

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select public.admin_set_setting('signup_policy', '{"mode": "domains", "domains": ["corp.test"]}');
reset role;
select pg_temp.check('domains: allowed domain passes, other domains and look-alikes do not',
  public.signup_check('ok@corp.test') = 'ok' and public.signup_check('OK@CORP.TEST') = 'ok'
  and public.signup_check('x@other.test') = 'not_allowed' and public.signup_check('x@corp.test.evil.test') = 'not_allowed' and public.signup_check('x@sub.corp.test') = 'not_allowed' and public.signup_check('') = 'not_allowed');
select pg_temp.check('domains: the database enforces it too',
  not pg_temp.denied($$insert into auth.users (id, email) values (gen_random_uuid(), 'fine@corp.test')$$)
  and pg_temp.denied($$insert into auth.users (id, email) values (gen_random_uuid(), 'nope@other.test')$$));

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select public.admin_set_setting('signup_policy', '{"mode": "open"}');
select public.admin_set_setting('blocklist', '{"emails": ["bad@x.test"], "domains": ["spam.test"]}');
reset role;
select pg_temp.check('blocklist: email and domain, case-insensitive; others unaffected',
  public.signup_check('bad@x.test') = 'not_allowed' and public.signup_check('BAD@X.TEST') = 'not_allowed' and public.signup_check('anyone@spam.test') = 'not_allowed'
  and public.signup_check('good@x.test') = 'ok'
  and pg_temp.denied($$insert into auth.users (id, email) values (gen_random_uuid(), 'bad@x.test')$$));
select pg_temp.check('the blocklist is never written to the audit log in full', (select count(*) = 1 from public.admin_audit_log where action = 'setting_changed' and meta ->> 'key' = 'blocklist' and not (meta ? 'to') and not (meta::text like '%bad@x.test%')));

-- what the public can see ------------------------------------------------------------
set local role anon;
select pg_temp.check('anon can read the public settings and run the sign-up check', (select public.public_settings() ->> 'signup_mode') = 'open' and public.signup_check('bad@x.test') = 'not_allowed');
select pg_temp.check('the public settings never include the blocklist or allowlist',
  not (public.public_settings()::text like '%bad@x.test%') and not (public.public_settings()::text like '%spam.test%') and not (public.public_settings()::text like '%blocklist%'));
select pg_temp.check('anon cannot read the table or use the admin functions', pg_temp.denied($$select * from public.app_settings$$) and pg_temp.denied($$select public.admin_get_settings()$$) and pg_temp.denied($$select public.admin_set_setting('features', '{}')$$));
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'settings tests failed'; end if; end $$;
rollback;
