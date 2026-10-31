-- Admin secrets (encrypted AI key) and site defaults: only admins write, nobody reads the ciphertext table directly,
-- the status never carries the value, and the defaults are closed sets. Rolled back at the end.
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
delete from public.app_settings;

-- user and support --------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');
select pg_temp.check('a user cannot set, clear or list secrets, or read the table',
  pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', repeat('x', 40), 'abcd')$$)
  and pg_temp.denied($$select public.admin_clear_secret('anthropic_api_key')$$)
  and pg_temp.denied($$select public.admin_secret_status()$$)
  and pg_temp.denied($$select * from public.app_secrets$$));
select pg_temp.as_user('50000000-0000-0000-0000-000000000501');
select pg_temp.check('support cannot set secrets', pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', repeat('x', 40), 'abcd')$$));

-- admin ---------------------------------------------------------------------------------
select pg_temp.as_user_aal1('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('an admin without two-step sign-in cannot set a secret', pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', repeat('x', 40), 'abcd')$$));
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('an admin can store the AI key ciphertext', not pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', 'v1.AAAAAAAAAAAA.BBBBBBBBBBBB.CCCCCCCCCCCC', 'wxyz', '203.0.113.7')$$));
select pg_temp.check('only known secret names, sane sizes and 4-character tails are accepted',
  pg_temp.denied($$select public.admin_set_secret('other_key', repeat('x', 40), 'abcd')$$)
  and pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', 'short', 'abcd')$$)
  and pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', repeat('x', 40), 'abcde')$$));
select pg_temp.check('the status shows the last four characters and never the ciphertext',
  (select public.admin_secret_status() -> 'anthropic_api_key' ->> 'last4') = 'wxyz' and not (public.admin_secret_status()::text like '%AAAAAAAAAAAA%'));
select pg_temp.check('a signed-in admin can still not read the table directly', pg_temp.denied($$select * from public.app_secrets$$));

-- the server read ------------------------------------------------------------------------
select pg_temp.as_user('11000000-0000-0000-0000-000000000001');
select pg_temp.check('a signed-in user can fetch the ciphertext for the server to decrypt', public.get_secret_cipher('anthropic_api_key') like 'v1.%');
reset role;
select pg_temp.check('the audit log holds the name and last four characters, not the ciphertext',
  (select count(*) = 1 from public.admin_audit_log where action = 'secret_changed' and meta ->> 'last4' = 'wxyz' and not (meta::text like '%AAAA%')));
set local role anon;
select pg_temp.check('anon can neither fetch the ciphertext nor change anything', pg_temp.denied($$select public.get_secret_cipher('anthropic_api_key')$$) and pg_temp.denied($$select public.admin_set_secret('anthropic_api_key', repeat('x', 40), 'abcd')$$));
reset role;
select pg_temp.check('the public settings never mention secrets', not (public.public_settings()::text ilike '%secret%' or public.public_settings()::text like '%AAAA%'));

set local role authenticated;
select pg_temp.as_user('a0000000-0000-0000-0000-00000000ad01');
select pg_temp.check('an admin can clear the key', not pg_temp.denied($$select public.admin_clear_secret('anthropic_api_key')$$));
select pg_temp.check('after clearing there is nothing to fetch', public.get_secret_cipher('anthropic_api_key') is null);

-- defaults and deletion settings -----------------------------------------------------------
select pg_temp.check('an admin can set a default language and theme', not pg_temp.denied($$select public.admin_set_setting('defaults', '{"language": "bn", "theme": "light"}')$$));
select pg_temp.check('the defaults reach the public settings', (public.public_settings() -> 'defaults' ->> 'language') = 'bn' and (public.public_settings() -> 'defaults' ->> 'theme') = 'light');
select pg_temp.check('only known languages, themes and keys are accepted',
  pg_temp.denied($$select public.admin_set_setting('defaults', '{"language": "fr"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('defaults', '{"theme": "neon"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('defaults', '{"other": "x"}')$$));
select pg_temp.check('the deletion grace period is 15 or 30 days and nothing else',
  not pg_temp.denied($$select public.admin_set_setting('deletion', '{"grace_days": 15}')$$)
  and not pg_temp.denied($$select public.admin_set_setting('deletion', '{"grace_days": 30}')$$)
  and pg_temp.denied($$select public.admin_set_setting('deletion', '{"grace_days": 7}')$$)
  and pg_temp.denied($$select public.admin_set_setting('deletion', '{"grace_days": "30"}')$$)
  and pg_temp.denied($$select public.admin_set_setting('deletion', '{}')$$));
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'secrets tests failed'; end if; end $$;
rollback;
