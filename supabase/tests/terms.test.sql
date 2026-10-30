-- Recorded consent (migration 018): sign-up stores the accepted Terms version, users cannot rewrite it directly, and
-- accept_terms() records a new version with the server's time. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/terms.test.sql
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

insert into auth.users (id, email, raw_user_meta_data) values
  ('7e000000-0000-0000-0000-000000000001', 'agreed@test.local', '{"full_name":"Agreed","terms_version":"2026-10-30"}'),
  ('7e000000-0000-0000-0000-000000000002', 'nometa@test.local', '{"full_name":"No meta"}'),
  ('7e000000-0000-0000-0000-000000000003', 'junk@test.local', '{"terms_version":"yesterday; drop table x"}');

select pg_temp.check('sign-up stores the accepted version and the time',
  (select terms_version = '2026-10-30' and terms_accepted_at is not null from public.profiles where id = '7e000000-0000-0000-0000-000000000001'));
select pg_temp.check('no version in the sign-up leaves it empty (the app asks on first visit)',
  (select terms_version is null and terms_accepted_at is null from public.profiles where id = '7e000000-0000-0000-0000-000000000002'));
select pg_temp.check('a malformed version is ignored and does not block the sign-up',
  (select terms_version is null from public.profiles where id = '7e000000-0000-0000-0000-000000000003'));

set local role authenticated;
select pg_temp.as_user('7e000000-0000-0000-0000-000000000002');
select pg_temp.check('a user cannot write the version or the time directly',
  pg_temp.denied($$update public.profiles set terms_version = '2030-01-01' where id = '7e000000-0000-0000-0000-000000000002'$$)
  and pg_temp.denied($$update public.profiles set terms_accepted_at = '2000-01-01' where id = '7e000000-0000-0000-0000-000000000002'$$));
select public.accept_terms('2026-11-15');
select pg_temp.check('accept_terms records the version for the caller',
  (select terms_version = '2026-11-15' and terms_accepted_at is not null from public.profiles where id = '7e000000-0000-0000-0000-000000000002'));
select pg_temp.check('accept_terms is written to the security log',
  exists (select 1 from public.audit_log where user_id = '7e000000-0000-0000-0000-000000000002' and event = 'terms_accepted' and meta ->> 'version' = '2026-11-15'));
select pg_temp.check('accept_terms refuses a malformed version', pg_temp.denied($$select public.accept_terms('latest')$$));
reset role;
select pg_temp.check('accept_terms leaves other users untouched',
  (select terms_version = '2026-10-30' from public.profiles where id = '7e000000-0000-0000-0000-000000000001'));

set local role anon;
select pg_temp.check('anon cannot accept terms', pg_temp.denied($$select public.accept_terms('2026-10-30')$$));
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'terms tests failed'; end if; end $$;
rollback;
