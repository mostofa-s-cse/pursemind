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


-- restore: notes, folders and todos come back with markers, folder ids remapped, old ones gone ------------------
set local role authenticated;
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000a');
select public.restore_backup('{"app":"pursemind","version":1,
  "note_folders":[{"id":"4e100000-0000-0000-0000-0000000000f1","name":"Restored folder"}],
  "notes":[{"id":"4e200000-0000-0000-0000-0000000000e1","folder_id":"4e100000-0000-0000-0000-0000000000f1","title":"হ্যালো","body":"{}","pinned":true}],
  "todos":[{"id":"4e300000-0000-0000-0000-0000000000d1","title":"Restored todo","due_date":"2026-11-30","done":false}]}'::jsonb);
select pg_temp.check('a restore replaces the user''s notes, folders and todos with the file''s',
  (select count(*) = 1 from public.notes) and (select count(*) = 1 from public.note_folders) and (select count(*) = 1 from public.todos)
  and (select title = 'Restored todo' and due_date = '2026-11-30' from public.todos));
select pg_temp.check('a restored note carries markers (base64url of the text) and keeps its pin',
  (select title_enc = 'plain:' || translate(encode(convert_to('হ্যালো', 'UTF8'), 'base64'), E'+/=\n', '-_') and body_enc = 'plain:e30' and pinned from public.notes));
select pg_temp.check('a restored note sits in the restored folder, under a new folder id',
  (select n.folder_id = f.id and f.id <> '4e100000-0000-0000-0000-0000000000f1' and f.name = 'Restored folder' from public.notes n join public.note_folders f on f.id = n.folder_id));

reset role;
select pg_temp.check('the sweep finds a user whose notes still carry markers',
  exists (select 1 from public.users_with_unsealed_amounts() u where u = '4e000000-0000-0000-0000-00000000000a'));

set local role authenticated;
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000a');
select public.seal_notes(jsonb_build_array(jsonb_build_object('id', (select id from public.notes), 'title_enc', 'v1.t.t.t', 'body_enc', 'v1.b.b.b')));
select pg_temp.check('seal_notes replaces the markers with ciphertext',
  (select title_enc = 'v1.t.t.t' and body_enc = 'v1.b.b.b' from public.notes));
select pg_temp.check('seal_notes never overwrites a column that is already ciphertext',
  public.seal_notes(jsonb_build_array(jsonb_build_object('id', (select id from public.notes), 'title_enc', 'v1.x.x.x', 'body_enc', 'v1.y.y.y'))) = 0
  and (select title_enc = 'v1.t.t.t' and body_enc = 'v1.b.b.b' from public.notes));
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000b');
select pg_temp.check('seal_notes cannot touch another user''s notes',
  public.seal_notes(jsonb_build_array(jsonb_build_object('id', '4e200000-0000-0000-0000-000000000001', 'title_enc', 'v1.z.z.z', 'body_enc', 'v1.z.z.z'))) = 0);
reset role;
select pg_temp.check('once sealed, the sweep no longer lists the user',
  not exists (select 1 from public.users_with_unsealed_amounts() u where u = '4e000000-0000-0000-0000-00000000000a'));
select pg_temp.check('anon cannot run seal_notes',
  not has_function_privilege('anon', 'public.seal_notes(jsonb)', 'execute'));


-- sealing a restored note keeps the edit date from the file --------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('4e000000-0000-0000-0000-00000000000a');
select public.restore_backup('{"app":"pursemind","version":1,
  "notes":[{"id":"4e200000-0000-0000-0000-0000000000e2","title":"old","body":"{}","created_at":"2020-01-01T00:00:00Z","updated_at":"2020-01-02T00:00:00Z"}]}'::jsonb);
select public.seal_notes(jsonb_build_array(jsonb_build_object('id', (select id from public.notes), 'title_enc', 'v1.t.t.t', 'body_enc', 'v1.b.b.b')));
select pg_temp.check('sealing a restored note keeps its original edit date',
  (select updated_at = '2020-01-02T00:00:00Z' from public.notes));
update public.notes set pinned = true;
select pg_temp.check('pinning does not move the edit date',
  (select updated_at = '2020-01-02T00:00:00Z' from public.notes));
update public.notes set folder_id = null, deleted_at = now();
select pg_temp.check('moving or trashing does not move the edit date',
  (select updated_at = '2020-01-02T00:00:00Z' from public.notes));
update public.notes set deleted_at = null, body_enc = 'v1.c.c.c';
select pg_temp.check('a change to the text moves the edit date to now',
  (select updated_at > now() - interval '1 minute' from public.notes));
reset role;

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'notes checks failed'; end if; end $$;
rollback;
