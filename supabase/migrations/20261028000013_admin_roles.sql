-- ---------------------------------------------------------------------------
-- Admin foundation: roles, suspension flags, an admin-only audit trail and the first admin functions.
-- Rules (see docs/ADMIN_PLAN.md): the role lives here, users can never change it, admins see metadata and
-- aggregates only, every admin action is logged, privileged work happens in SECURITY DEFINER functions.
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column role text not null default 'user' check (role in ('user', 'support', 'admin')),
  add column suspended_at timestamptz,
  add column suspended_reason text check (char_length(suspended_reason) <= 300);
create index profiles_role_idx on public.profiles (role) where role <> 'user';

-- The owner policy on profiles is FOR ALL. Narrow what an API user may do with their own row: no creating or
-- deleting it (a deleted-and-recreated row could carry any role) and updates only on ordinary columns.
revoke insert, update, delete on public.profiles from authenticated;
grant update (full_name, currency, locale, month_start_day) on public.profiles to authenticated;

-- Second wall: even if a grant is widened later, API roles cannot touch the privileged columns. Code running as
-- the function owner (admin_set_role, handle_new_user, the service role) is not an API role and passes.
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.role <> 'user' or new.suspended_at is not null or new.suspended_reason is not null then
        raise exception 'not allowed' using errcode = '42501';
      end if;
    elsif new.role is distinct from old.role
       or new.suspended_at is distinct from old.suspended_at
       or new.suspended_reason is distinct from old.suspended_reason then
      raise exception 'not allowed' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_profile_privileged_columns() from public, anon, authenticated;
create trigger profiles_guard before insert or update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();

-- ---------------------------------------------------------------------------
-- role checks (read the database, never user_metadata which the user can edit)
-- ---------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.role = 'admin' and p.suspended_at is null from public.profiles p where p.id = (select auth.uid())), false)
$$;

create or replace function public.is_support()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.role in ('support', 'admin') and p.suspended_at is null from public.profiles p where p.id = (select auth.uid())), false)
$$;

revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_support() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_support() to authenticated;

-- ---------------------------------------------------------------------------
-- admin audit trail: readable by support and admin, writable only by the functions below
-- ---------------------------------------------------------------------------
create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) between 1 and 60),
  target_user_id uuid, -- no foreign key on purpose: the record must outlive a deleted user
  ip text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now(),
  check (octet_length(meta::text) <= 4000)
);
create index admin_audit_created_idx on public.admin_audit_log (created_at desc);
create index admin_audit_actor_idx on public.admin_audit_log (actor_id, created_at desc);
create index admin_audit_target_idx on public.admin_audit_log (target_user_id, created_at desc);

alter table public.admin_audit_log enable row level security;
create policy admin_audit_read on public.admin_audit_log for select to authenticated
  using ((select public.is_support()));
revoke all on public.admin_audit_log from authenticated, anon;
grant select on public.admin_audit_log to authenticated;

-- Internal writer. Not callable by API roles: admins must not be able to invent log lines.
create or replace function public.admin_audit(p_action text, p_target uuid default null, p_meta jsonb default '{}', p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_log (actor_id, action, target_user_id, ip, meta)
  values (auth.uid(), p_action, p_target, left(p_ip, 64), coalesce(p_meta, '{}'));
end;
$$;
revoke all on function public.admin_audit(text, uuid, jsonb, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- admin functions
-- ---------------------------------------------------------------------------
create or replace function public.admin_set_role(p_user uuid, p_role text, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old text;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_role is null or p_role not in ('user', 'support', 'admin') then
    raise exception 'invalid role' using errcode = '22023';
  end if;
  if p_user = auth.uid() then
    raise exception 'you cannot change your own role' using errcode = '42501';
  end if;

  select role into v_old from public.profiles where id = p_user for update;
  if not found then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  if v_old = 'admin' and p_role <> 'admin'
     and not exists (select 1 from public.profiles where role = 'admin' and suspended_at is null and id <> p_user) then
    raise exception 'cannot remove the last admin' using errcode = '42501';
  end if;
  if v_old = p_role then return; end if;

  update public.profiles set role = p_role where id = p_user;
  perform public.admin_audit('role_changed', p_user, jsonb_build_object('from', v_old, 'to', p_role), p_ip);
end;
$$;
revoke execute on function public.admin_set_role(uuid, text, text) from public, anon;
grant execute on function public.admin_set_role(uuid, text, text) to authenticated;

-- Aggregates only: counts, never anyone's financial rows.
create or replace function public.admin_overview()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_support() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users_total', (select count(*) from public.profiles),
    'users_new_7d', (select count(*) from public.profiles where created_at >= now() - interval '7 days'),
    'users_active_7d', (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days'),
    'admins', (select count(*) from public.profiles where role = 'admin'),
    'support', (select count(*) from public.profiles where role = 'support'),
    'suspended', (select count(*) from public.profiles where suspended_at is not null),
    'jobs_queued', (select count(*) from public.jobs where status = 'queued'),
    'jobs_running', (select count(*) from public.jobs where status = 'running'),
    'jobs_failed_24h', (select count(*) from public.jobs where status = 'failed' and finished_at >= now() - interval '24 hours')
  );
end;
$$;
revoke execute on function public.admin_overview() from public, anon;
grant execute on function public.admin_overview() to authenticated;

-- Owner-run bootstrap (`pnpm admin:grant`): the only way to create the first admin. Callable by the service role
-- only, so it needs the service key that never reaches the web app.
create or replace function public.admin_grant_cli(p_email text, p_role text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_old text;
begin
  if p_role is null or p_role not in ('user', 'support', 'admin') then
    raise exception 'invalid role' using errcode = '22023';
  end if;
  select id into v_id from auth.users where lower(email) = lower(p_email);
  if v_id is null then
    raise exception 'no user with that email' using errcode = 'P0002';
  end if;
  select role into v_old from public.profiles where id = v_id for update;
  if v_old is distinct from p_role then
    update public.profiles set role = p_role where id = v_id;
    insert into public.admin_audit_log (actor_id, action, target_user_id, meta)
    values (null, 'role_changed_cli', v_id, jsonb_build_object('from', v_old, 'to', p_role));
  end if;
  return v_id;
end;
$$;
revoke all on function public.admin_grant_cli(text, text) from public, anon, authenticated;
grant execute on function public.admin_grant_cli(text, text) to service_role;
