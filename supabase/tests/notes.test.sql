-- Notes, note folders and todos (migration 038): row level security, folder behaviour, length checks, the todo_due
-- notification type, and the 30 day trash purge. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/notes.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values
  ('4e000000-0000-0000-0000-00000000000a', 'notes-a@test.local'),
  ('4e000000-0000-0000-0000-00000000000b', 'notes-b@test.local');

-- as user A ------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000a');

insert into public.note_folders (id, user_id, name) values ('4e100000-0000-0000-0000-000000000001', '4e000000-0000-0000-0000-00000000000a', 'Ideas');
insert into public.notes (id, user_id, folder_id, title_enc, body_enc)
values ('4e200000-0000-0000-0000-000000000001', '4e000000-0000-0000-0000-00000000000a', '4e100000-0000-0000-0000-000000000001', 'v1.a.b.c', 'v1.d.e.f');
insert into public.todos (id, user_id, title, due_date)
values ('4e300000-0000-0000-0000-000000000001', '4e000000-0000-0000-0000-00000000000a', 'Pay bill', '2026-11-30');

select pg_temp.check('a note defaults to version 1, not pinned, not deleted',
  (select version = 1 and not pinned and deleted_at is null from public.notes where id = '4e200000-0000-0000-0000-000000000001'));
select pg_temp.check('a todo defaults to not done',
  (select not done and done_at is null from public.todos where id = '4e300000-0000-0000-0000-000000000001'));

select pg_temp.check('a folder name must be 1 to 60 characters',
  pg_temp.denied($$insert into public.note_folders (user_id, name) values ('4e000000-0000-0000-0000-00000000000a', '')$$)
  and pg_temp.denied($$insert into public.note_folders (user_id, name) values ('4e000000-0000-0000-0000-00000000000a', repeat('x', 61))$$));
select pg_temp.check('folder names are unique per user, ignoring case',
  pg_temp.denied($$insert into public.note_folders (user_id, name) values ('4e000000-0000-0000-0000-00000000000a', 'ideas')$$));
select pg_temp.check('a todo title must be 1 to 200 characters',
  pg_temp.denied($$insert into public.todos (user_id, title) values ('4e000000-0000-0000-0000-00000000000a', '')$$)
  and pg_temp.denied($$insert into public.todos (user_id, title) values ('4e000000-0000-0000-0000-00000000000a', repeat('x', 201))$$));
select pg_temp.check('a note needs both ciphertext columns',
  pg_temp.denied($$insert into public.notes (user_id, title_enc) values ('4e000000-0000-0000-0000-00000000000a', 'v1.a.b.c')$$));
select pg_temp.check('the todo_due notification type is accepted',
  not pg_temp.denied($$insert into public.notifications (user_id, type, title, dedupe_key)
    values ('4e000000-0000-0000-0000-00000000000a', 'todo_due', 'notifications.todoDue', 'todo:x')$$));

-- as user B ------------------------------------------------------------------
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000b');
select pg_temp.check('B sees none of A''s folders, notes or todos',
  (select (select count(*) from public.note_folders) + (select count(*) from public.notes) + (select count(*) from public.todos) = 0));
update public.notes set pinned = true where id = '4e200000-0000-0000-0000-000000000001';
delete from public.todos where id = '4e300000-0000-0000-0000-000000000001';
delete from public.note_folders where id = '4e100000-0000-0000-0000-000000000001';
select pg_temp.check('B cannot plant rows as A',
  pg_temp.denied($$insert into public.notes (user_id, title_enc, body_enc) values ('4e000000-0000-0000-0000-00000000000a', 'v1.a.b.c', 'v1.d.e.f')$$)
  and pg_temp.denied($$insert into public.todos (user_id, title) values ('4e000000-0000-0000-0000-00000000000a', 'x')$$)
  and pg_temp.denied($$insert into public.note_folders (user_id, name) values ('4e000000-0000-0000-0000-00000000000a', 'x')$$));
select pg_temp.check('a note cannot point at another user''s folder',
  pg_temp.denied($$insert into public.notes (user_id, folder_id, title_enc, body_enc)
    values ('4e000000-0000-0000-0000-00000000000b', '4e100000-0000-0000-0000-000000000001', 'v1.a.b.c', 'v1.d.e.f')$$));

-- back to A: B's attempts changed nothing --------------------------------------
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000a');
select pg_temp.check('A''s rows are untouched by B',
  (select not pinned from public.notes where id = '4e200000-0000-0000-0000-000000000001')
  and exists (select 1 from public.todos where id = '4e300000-0000-0000-0000-000000000001')
  and exists (select 1 from public.note_folders where id = '4e100000-0000-0000-0000-000000000001'));

delete from public.note_folders where id = '4e100000-0000-0000-0000-000000000001';
select pg_temp.check('deleting a folder keeps its notes and clears folder_id',
  (select folder_id is null from public.notes where id = '4e200000-0000-0000-0000-000000000001'));

-- privileges -----------------------------------------------------------------
reset role;
select pg_temp.check('anon has no privilege on the new tables',
  (select count(*) = 0 from information_schema.role_table_grants
    where table_schema = 'public' and table_name in ('notes', 'note_folders', 'todos') and grantee in ('anon', 'service_role')));
select pg_temp.check('authenticated cannot truncate, reference or trigger the new tables',
  (select count(*) = 0 from information_schema.role_table_grants
    where table_schema = 'public' and table_name in ('notes', 'note_folders', 'todos') and grantee = 'authenticated'
      and privilege_type in ('TRUNCATE', 'REFERENCES', 'TRIGGER')));
select pg_temp.check('nobody but the owner can run purge_deleted_notes',
  not has_function_privilege('anon', 'public.purge_deleted_notes()', 'execute')
  and not has_function_privilege('authenticated', 'public.purge_deleted_notes()', 'execute'));

-- trash purge ------------------------------------------------------------------
insert into public.notes (id, user_id, title_enc, body_enc, deleted_at) values
  ('4e200000-0000-0000-0000-000000000031', '4e000000-0000-0000-0000-00000000000a', 'v1.a.b.c', 'v1.d.e.f', now() - interval '31 days'),
  ('4e200000-0000-0000-0000-000000000029', '4e000000-0000-0000-0000-00000000000a', 'v1.a.b.c', 'v1.d.e.f', now() - interval '29 days');
select pg_temp.check('purge_deleted_notes removes notes trashed over 30 days ago and returns the count',
  public.purge_deleted_notes() = 1);
select pg_temp.check('a note trashed 29 days ago and a live note survive the purge',
  (select count(*) = 2 from public.notes where id in ('4e200000-0000-0000-0000-000000000029', '4e200000-0000-0000-0000-000000000001')));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'notes checks failed'; end if; end $$;
rollback;
