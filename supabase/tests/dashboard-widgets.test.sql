-- profiles.dashboard_widgets (migration 032): a user saves which dashboard widgets are hidden, only for themselves, and
-- only a small JSON object is accepted. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/dashboard-widgets.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values ('7e300000-0000-0000-0000-000000000001', 'dw1@test.local'), ('7e300000-0000-0000-0000-000000000002', 'dw2@test.local');
set local role authenticated;
select pg_temp.as_user('7e300000-0000-0000-0000-000000000001');

select pg_temp.check('a new profile has no saved layout (the default)',
  (select dashboard_widgets is null from public.profiles where id = '7e300000-0000-0000-0000-000000000001'));
update public.profiles set dashboard_widgets = '{"hidden": ["goals", "heatmap"]}' where id = '7e300000-0000-0000-0000-000000000001';
select pg_temp.check('a user can save their own hidden widgets',
  (select dashboard_widgets -> 'hidden' = '["goals", "heatmap"]'::jsonb from public.profiles where id = '7e300000-0000-0000-0000-000000000001'));
select pg_temp.check('and reset it to the default with null',
  not pg_temp.denied($$update public.profiles set dashboard_widgets = null where id = '7e300000-0000-0000-0000-000000000001'$$));
select pg_temp.check('only an object is accepted, not a list or a string',
  pg_temp.denied($$update public.profiles set dashboard_widgets = '["goals"]' where id = '7e300000-0000-0000-0000-000000000001'$$)
  and pg_temp.denied($$update public.profiles set dashboard_widgets = '"goals"' where id = '7e300000-0000-0000-0000-000000000001'$$));
select pg_temp.check('and it must be small (at most 1000 bytes)',
  pg_temp.denied(format($f$update public.profiles set dashboard_widgets = jsonb_build_object('hidden', jsonb_build_array(%L)) where id = '7e300000-0000-0000-0000-000000000001'$f$, repeat('x', 1100))));

select pg_temp.as_user('7e300000-0000-0000-0000-000000000002');
update public.profiles set dashboard_widgets = '{"hidden": ["debts"]}' where id = '7e300000-0000-0000-0000-000000000001';
select pg_temp.check('another user cannot change it (the row is not even visible to them)',
  (select count(*) = 0 from public.profiles where id = '7e300000-0000-0000-0000-000000000001'));
reset role;
select pg_temp.check('and nothing was written to the first profile',
  (select dashboard_widgets is null from public.profiles where id = '7e300000-0000-0000-0000-000000000001'));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'dashboard-widgets checks failed'; end if; end $$;
rollback;
