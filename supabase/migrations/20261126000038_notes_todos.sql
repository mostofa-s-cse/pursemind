-- Notes, note folders and todos.
-- notes.title_enc / body_enc hold AES-256-GCM ciphertext written by the app (a key derived from DATA_ENCRYPTION_KEY),
-- so a copy of the database alone shows no note text. Todo titles stay plain on purpose: the calendar and the
-- notification sync read them on the server and notification bodies are plain text.

create table public.note_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index note_folders_user_name_idx on public.note_folders (user_id, lower(name));

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  folder_id uuid,
  title_enc text not null,
  body_enc text not null,
  pinned boolean not null default false,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  -- A note can only sit in its owner's folder. Deleting the folder keeps the note and clears folder_id only.
  foreign key (folder_id, user_id) references public.note_folders (id, user_id) on delete set null (folder_id)
);
create index notes_user_updated_idx on public.notes (user_id, updated_at desc) where deleted_at is null;
create index notes_deleted_idx on public.notes (deleted_at) where deleted_at is not null;
create trigger notes_updated_at before update on public.notes
  for each row execute function public.set_updated_at();

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  due_date date,
  done boolean not null default false,
  done_at timestamptz,
  created_at timestamptz not null default now()
);
create index todos_user_due_idx on public.todos (user_id, due_date) where not done;

do $$
declare
  t text;
begin
  foreach t in array array['note_folders', 'notes', 'todos'] loop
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

-- Reminders for todos (see syncNotifications).
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('budget_warning', 'budget_exceeded', 'bill_due', 'goal_reached', 'debt_due', 'todo_due', 'system'));

-- Trash: a note stays in "Recently deleted" for 30 days, then goes for good.
create or replace function public.purge_deleted_notes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  delete from public.notes where deleted_at is not null and deleted_at < now() - interval '30 days';
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.purge_deleted_notes() from public, anon, authenticated;
grant execute on function public.purge_deleted_notes() to service_role;

do $$
begin
  perform cron.schedule('hisabai-purge-deleted-notes', '37 3 * * *', $cron$select public.purge_deleted_notes()$cron$);
exception when others then
  raise notice 'pg_cron not available (%): run purge_deleted_notes() from the worker scheduler', sqlerrm;
end;
$$;
