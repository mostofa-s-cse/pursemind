-- AI chats (migration 042): row level security, the chat/owner link, role check, cascades, grants. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/ai-chats.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values
  ('4c000000-0000-0000-0000-00000000000a', 'chat-a@test.local'),
  ('4c000000-0000-0000-0000-00000000000b', 'chat-b@test.local');

set local role authenticated;
select pg_temp.as_user('4c000000-0000-0000-0000-00000000000a');
insert into public.ai_chats (id, user_id, title_enc) values ('4c100000-0000-0000-0000-000000000001', '4c000000-0000-0000-0000-00000000000a', 'v1.a.b.c');
insert into public.ai_chat_messages (chat_id, user_id, role, content_enc) values
  ('4c100000-0000-0000-0000-000000000001', '4c000000-0000-0000-0000-00000000000a', 'user', 'v1.d.e.f'),
  ('4c100000-0000-0000-0000-000000000001', '4c000000-0000-0000-0000-00000000000a', 'assistant', 'v1.g.h.i');
select pg_temp.check('the owner reads a chat and its messages',
  (select count(*) from public.ai_chats) = 1 and (select count(*) from public.ai_chat_messages) = 2);
select pg_temp.check('a message role must be user or assistant',
  pg_temp.denied($$insert into public.ai_chat_messages (chat_id, user_id, role, content_enc) values ('4c100000-0000-0000-0000-000000000001', '4c000000-0000-0000-0000-00000000000a', 'system', 'x')$$));
select pg_temp.check('a chat and a message need ciphertext',
  pg_temp.denied($$insert into public.ai_chats (user_id, title_enc) values ('4c000000-0000-0000-0000-00000000000a', null)$$)
  and pg_temp.denied($$insert into public.ai_chat_messages (chat_id, user_id, role, content_enc) values ('4c100000-0000-0000-0000-000000000001', '4c000000-0000-0000-0000-00000000000a', 'user', null)$$));
select pg_temp.check('a user cannot create a chat for someone else',
  pg_temp.denied($$insert into public.ai_chats (user_id, title_enc) values ('4c000000-0000-0000-0000-00000000000b', 'x')$$));

-- as user B ------------------------------------------------------------------
select pg_temp.as_user('4c000000-0000-0000-0000-00000000000b');
select pg_temp.check('another user sees no chats or messages',
  (select count(*) from public.ai_chats) = 0 and (select count(*) from public.ai_chat_messages) = 0);
select pg_temp.check('another user cannot add a message to someone else''s chat',
  pg_temp.denied($$insert into public.ai_chat_messages (chat_id, user_id, role, content_enc) values ('4c100000-0000-0000-0000-000000000001', '4c000000-0000-0000-0000-00000000000b', 'user', 'x')$$));
update public.ai_chats set title_enc = 'hacked';
delete from public.ai_chats;
reset role;
select pg_temp.check('another user cannot change or delete the chat',
  (select title_enc = 'v1.a.b.c' from public.ai_chats where id = '4c100000-0000-0000-0000-000000000001'));

-- cascades -------------------------------------------------------------------
set local role authenticated;
select pg_temp.as_user('4c000000-0000-0000-0000-00000000000a');
delete from public.ai_chats where id = '4c100000-0000-0000-0000-000000000001';
reset role;
select pg_temp.check('deleting a chat deletes its messages', (select count(*) from public.ai_chat_messages) = 0);

insert into public.ai_chats (id, user_id, title_enc) values ('4c100000-0000-0000-0000-000000000002', '4c000000-0000-0000-0000-00000000000a', 'v1.a.b.c');
insert into public.ai_chat_messages (chat_id, user_id, role, content_enc) values ('4c100000-0000-0000-0000-000000000002', '4c000000-0000-0000-0000-00000000000a', 'user', 'v1.d.e.f');
delete from public.profiles where id = '4c000000-0000-0000-0000-00000000000a';
select pg_temp.check('deleting the account deletes its chats and messages',
  (select count(*) from public.ai_chats) = 0 and (select count(*) from public.ai_chat_messages) = 0);

select pg_temp.check('anon has no access and authenticated cannot truncate',
  not has_table_privilege('anon', 'public.ai_chats', 'select')
  and not has_table_privilege('anon', 'public.ai_chat_messages', 'select')
  and not has_table_privilege('authenticated', 'public.ai_chats', 'truncate')
  and not has_table_privilege('authenticated', 'public.ai_chat_messages', 'truncate'));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'ai chat checks failed'; end if; end $$;
rollback;
