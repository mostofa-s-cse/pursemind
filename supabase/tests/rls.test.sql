-- Row level security matrix: for every user-owned table, a second user can neither see, change, delete nor plant
-- rows belonging to the first, and anon sees nothing. Also guards the privileges the API roles must not have.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/rls.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;

-- structure -----------------------------------------------------------------
select pg_temp.check('every public table has RLS enabled and at least one policy',
  (select count(*) = 0 from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r'
      and (not c.relrowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))));
select pg_temp.check('no policy is open to everyone (using true / no auth.uid check)',
  (select count(*) = 0 from pg_policies where schemaname = 'public' and (qual is null or qual !~ 'auth\.uid\(\)|is_support\(\)|is_admin\(\)')));
select pg_temp.check('anon has no privilege on any public table',
  (select count(*) = 0 from information_schema.role_table_grants where table_schema = 'public' and grantee = 'anon'));
select pg_temp.check('authenticated cannot TRUNCATE (it ignores RLS), REFERENCES or TRIGGER',
  (select count(*) = 0 from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'authenticated' and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')));
select pg_temp.check('audit_log, admin_audit_log and jobs are read-only for authenticated',
  (select count(*) = 0 from information_schema.role_table_grants
    where table_schema = 'public' and grantee = 'authenticated' and table_name in ('audit_log', 'admin_audit_log', 'jobs')
      and privilege_type in ('INSERT', 'UPDATE', 'DELETE')));

-- data ----------------------------------------------------------------------
insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'rls-a@test.local'), ('bbbbbbbb-0000-0000-0000-0000000000b1', 'rls-b@test.local');
insert into public.accounts (id, user_id, name, type, opening_balance_enc) values
  ('a0000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'A wallet', 'cash', 'v1.x.y.z'),
  ('b0000000-0000-0000-0000-0000000000b1', 'bbbbbbbb-0000-0000-0000-0000000000b1', 'B wallet', 'cash', 'v1.x.y.z');
insert into public.transactions (user_id, account_id, type, amount_enc) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'a0000000-0000-0000-0000-0000000000a1', 'expense', 'v1.x.y.z');
insert into public.savings_goals (id, user_id, name, target_amount) values ('a1000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'G', 500);
insert into public.goal_contributions (user_id, goal_id, amount, kind) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'a1000000-0000-0000-0000-0000000000a1', 50, 'deposit');
insert into public.debts (id, user_id, person_name, direction, principal) values ('a2000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'P', 'lent', 100);
insert into public.jobs (user_id, type) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'notifications.sync');
insert into public.note_folders (id, user_id, name) values ('a3000000-0000-0000-0000-0000000000a1', 'aaaaaaaa-0000-0000-0000-0000000000a1', 'F');
insert into public.notes (user_id, folder_id, title_enc, body_enc) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'a3000000-0000-0000-0000-0000000000a1', 'v1.a.b.c', 'v1.d.e.f');
insert into public.todos (user_id, title) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'T');
select public.write_audit('login') from (select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-0000000000a1', true)) s;

create temp table owned as
  select c.relname as tbl from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'r' and c.relname <> 'profiles'
    and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'user_id' and not a.attisdropped);
grant select on owned to public;
create temp table seen (tbl text, visible bigint, changed bigint, removed bigint);
grant all on seen to public;

-- as user B ------------------------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-0000000000b1', true);

do $$
declare t text; v bigint; u bigint; d bigint;
begin
  for t in select tbl from owned loop
    execute format('select count(*) from public.%I where user_id = %L', t, 'aaaaaaaa-0000-0000-0000-0000000000a1') into v;
    -- update/delete are attempted on A's rows; RLS must make them touch nothing (or be refused outright)
    begin
      execute format('with x as (update public.%I set user_id = user_id where user_id = %L returning 1) select count(*) from x', t, 'aaaaaaaa-0000-0000-0000-0000000000a1') into u;
    exception when insufficient_privilege then u := 0; end;
    begin
      execute format('with x as (delete from public.%I where user_id = %L returning 1) select count(*) from x', t, 'aaaaaaaa-0000-0000-0000-0000000000a1') into d;
    exception when insufficient_privilege then d := 0; end;
    insert into seen values (t, v, u, d);
  end loop;
end $$;

select pg_temp.check('user B sees none of user A''s rows in any table', (select count(*) = 0 from seen where visible > 0));
select pg_temp.check('user B updates none of user A''s rows in any table', (select count(*) = 0 from seen where changed > 0));
select pg_temp.check('user B deletes none of user A''s rows in any table', (select count(*) = 0 from seen where removed > 0));
select pg_temp.check('the matrix actually covered every owned table', (select count(*) >= 12 from seen));
select pg_temp.check('user B cannot read A''s profile', (select count(*) = 0 from public.profiles where id = 'aaaaaaaa-0000-0000-0000-0000000000a1'));
select pg_temp.check('user B still sees their own account', (select count(*) = 1 from public.accounts));

do $$ begin
  insert into public.accounts (user_id, name, type, opening_balance_enc) values ('aaaaaaaa-0000-0000-0000-0000000000a1', 'planted', 'cash', 'v1.x.y.z');
  perform pg_temp.check('user B cannot create an account as user A', false);
exception when others then perform pg_temp.check('user B cannot create an account as user A', true); end $$;

do $$ begin
  insert into public.transactions (user_id, account_id, type, amount_enc) values ('bbbbbbbb-0000-0000-0000-0000000000b1', 'a0000000-0000-0000-0000-0000000000a1', 'income', 'v1.x.y.z');
  perform pg_temp.check('user B cannot book a transaction onto user A''s account', false);
exception when others then perform pg_temp.check('user B cannot book a transaction onto user A''s account', true); end $$;

do $$ begin
  update public.profiles set id = 'aaaaaaaa-0000-0000-0000-0000000000a1' where id = 'bbbbbbbb-0000-0000-0000-0000000000b1';
  perform pg_temp.check('user B cannot reassign their profile to user A', false);
exception when others then perform pg_temp.check('user B cannot reassign their profile to user A', true); end $$;

do $$ begin
  truncate public.transactions;
  perform pg_temp.check('user B cannot TRUNCATE', false);
exception when insufficient_privilege then perform pg_temp.check('user B cannot TRUNCATE', true); end $$;

do $$ begin
  insert into public.jobs (user_id, type) values ('bbbbbbbb-0000-0000-0000-0000000000b1', 'notifications.sync');
  perform pg_temp.check('user B cannot insert jobs directly (queue goes through enqueue_job)', false);
exception when insufficient_privilege then perform pg_temp.check('user B cannot insert jobs directly (queue goes through enqueue_job)', true); end $$;

-- as anon --------------------------------------------------------------------
reset role;
set local role anon;
do $$
declare t text; denied int := 0;
begin
  for t in select tbl from owned loop
    begin
      execute format('select count(*) from public.%I', t);
    exception when insufficient_privilege then denied := denied + 1; end;
  end loop;
  perform pg_temp.check('anon is refused on every owned table', denied = (select count(*) from owned));
end $$;
reset role;

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'RLS tests failed'; end if; end $$;
rollback;
