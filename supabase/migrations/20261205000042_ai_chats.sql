-- AI assistant chats: a list of conversations per user, each with its messages.
-- Titles and message texts are AES-256-GCM ciphertext written by the app (a key derived from DATA_ENCRYPTION_KEY, see
-- src/lib/chat-crypto.ts), because answers quote balances and transactions. Deleting a chat deletes its messages, and
-- deleting the account deletes both through the profile.

create table public.ai_chats (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title_enc text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index ai_chats_user_updated_idx on public.ai_chats (user_id, updated_at desc);
create trigger ai_chats_updated_at before update on public.ai_chats
  for each row execute function public.set_updated_at();

create table public.ai_chat_messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid not null,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content_enc text not null,
  created_at timestamptz not null default now(),
  -- A message can only sit in its owner's chat.
  foreign key (chat_id, user_id) references public.ai_chats (id, user_id) on delete cascade
);
create index ai_chat_messages_chat_idx on public.ai_chat_messages (chat_id, created_at);

do $$
declare
  t text;
begin
  foreach t in array array['ai_chats', 'ai_chat_messages'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      t || '_owner', t);
    execute format('revoke all on public.%I from anon, service_role', t);
    execute format('revoke truncate, references, trigger on public.%I from authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end;
$$;
