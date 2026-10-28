-- Storage isolation for the transient buckets (exports, imports). Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/storage.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;

insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'sa@test.local'), ('bbbbbbbb-0000-0000-0000-00000000000b', 'sb@test.local');
insert into storage.objects (bucket_id, name, owner) values
  ('exports', 'aaaaaaaa-0000-0000-0000-00000000000a/report.csv', null),
  ('imports', 'aaaaaaaa-0000-0000-0000-00000000000a/backup.json', null),
  ('exports', 'bbbbbbbb-0000-0000-0000-00000000000b/mine.csv', null);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-00000000000b', true);
select pg_temp.check('user sees only their own export files', (select count(*) = 1 and bool_and(name like 'bbbbbbbb%') from storage.objects where bucket_id in ('exports', 'imports')));
select pg_temp.check('user cannot read another user''s export', (select count(*) = 0 from storage.objects where name like 'aaaaaaaa%'));

do $$ begin
  insert into storage.objects (bucket_id, name) values ('exports', 'aaaaaaaa-0000-0000-0000-00000000000a/planted.csv');
  perform pg_temp.check('user cannot write into another user''s folder', false);
exception when insufficient_privilege or others then perform pg_temp.check('user cannot write into another user''s folder', true); end $$;

do $$ begin
  insert into storage.objects (bucket_id, name) values ('exports', 'bbbbbbbb-0000-0000-0000-00000000000b/own.csv');
  perform pg_temp.check('user can write into their own folder', true);
exception when others then perform pg_temp.check('user can write into their own folder', false); end $$;

reset role; set local role anon;
select pg_temp.check('anonymous users see no transient files', (select count(*) = 0 from storage.objects where bucket_id in ('exports', 'imports')));

reset role;
select pg_temp.check('buckets are private', (select bool_and(not public) from storage.buckets where id in ('exports', 'imports')));
select pg_temp.check('imports only accepts JSON', (select allowed_mime_types = array['application/json'] from storage.buckets where id = 'imports'));

select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'storage tests failed'; end if; end $$;
rollback;
