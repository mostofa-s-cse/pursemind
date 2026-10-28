-- ---------------------------------------------------------------------------
-- Admin user management (phase 2 of docs/ADMIN_PLAN.md). Metadata and counts only: nothing here returns a
-- transaction, balance, note or receipt. Every function checks the caller's role itself, and every change is logged.
-- ---------------------------------------------------------------------------

create index if not exists profiles_created_idx on public.profiles (created_at desc, id desc);

create or replace function public.admin_list_users(
  p_search text default null,
  p_limit integer default 25,
  p_before_created timestamptz default null,
  p_before_id uuid default null
)
returns table (
  user_id uuid,
  email text,
  full_name text,
  role text,
  locale text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz,
  suspended_at timestamptz,
  accounts_count bigint,
  transactions_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_limit integer := least(greatest(coalesce(p_limit, 25), 1), 100);
  v_like text := null;
begin
  if not public.is_support() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if nullif(btrim(p_search), '') is not null then
    -- escape LIKE wildcards so "%" or "_" in a search box match themselves
    v_like := '%' || replace(replace(replace(left(btrim(p_search), 100), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  end if;

  return query
  with page as (
    select p.id as uid, p.full_name, p.role, p.locale, p.created_at, p.suspended_at,
           u.email::text as email, u.last_sign_in_at, u.email_confirmed_at
      from public.profiles p
      join auth.users u on u.id = p.id
     where (v_like is null or u.email ilike v_like escape '\' or p.full_name ilike v_like escape '\')
       and (p_before_created is null or (p.created_at, p.id) < (p_before_created, p_before_id))
     order by p.created_at desc, p.id desc
     limit v_limit
  )
  select page.uid, page.email, page.full_name, page.role, page.locale, page.created_at, page.last_sign_in_at,
         page.email_confirmed_at, page.suspended_at,
         (select count(*) from public.accounts a where a.user_id = page.uid),
         (select count(*) from public.transactions t where t.user_id = page.uid)
    from page
   order by page.created_at desc, page.uid desc;
end;
$$;

create or replace function public.admin_get_user(p_user uuid, p_ip text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_out jsonb;
begin
  if not public.is_support() then
    raise exception 'forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'id', p.id,
    'email', u.email,
    'full_name', p.full_name,
    'role', p.role,
    'locale', p.locale,
    'currency', p.currency,
    'created_at', p.created_at,
    'last_sign_in_at', u.last_sign_in_at,
    'email_confirmed_at', u.email_confirmed_at,
    'suspended_at', p.suspended_at,
    'suspended_reason', p.suspended_reason,
    'counts', jsonb_build_object(
      'accounts', (select count(*) from public.accounts where user_id = p.id),
      'transactions', (select count(*) from public.transactions where user_id = p.id),
      'transfers', (select count(*) from public.transfers where user_id = p.id),
      'budgets', (select count(*) from public.budgets where user_id = p.id),
      'goals', (select count(*) from public.savings_goals where user_id = p.id),
      'debts', (select count(*) from public.debts where user_id = p.id),
      'recurring', (select count(*) from public.recurring_transactions where user_id = p.id)
    ),
    'files', (select jsonb_build_object('count', count(*), 'bytes', coalesce(sum((o.metadata ->> 'size')::bigint), 0))
                from storage.objects o where o.name like p.id::text || '/%'),
    'recent_events', coalesce((select jsonb_agg(jsonb_build_object('event', e.event, 'ip', e.ip, 'user_agent', e.user_agent, 'created_at', e.created_at) order by e.created_at desc)
                                 from (select * from public.audit_log where user_id = p.id order by created_at desc limit 15) e), '[]'::jsonb),
    'active_sessions', (select count(*) from auth.sessions where user_id = p.id)
  )
  into v_out
  from public.profiles p join auth.users u on u.id = p.id
  where p.id = p_user;

  if v_out is null then
    raise exception 'user not found' using errcode = 'P0002';
  end if;
  -- looking at someone's account details is itself an access worth recording
  perform public.admin_audit('user_viewed', p_user, '{}', p_ip);
  return v_out;
end;
$$;

create or replace function public.admin_suspend_user(p_user uuid, p_reason text, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_sessions integer;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'you cannot suspend yourself' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) not between 3 and 300 then
    raise exception 'a reason of 3 to 300 characters is required' using errcode = '22023';
  end if;
  select role into v_role from public.profiles where id = p_user for update;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  if v_role = 'admin' then
    raise exception 'change this admin''s role before suspending them' using errcode = '42501';
  end if;

  update public.profiles set suspended_at = now(), suspended_reason = btrim(p_reason) where id = p_user;
  -- the auth server refuses sign-in while banned_until is in the future
  update auth.users set banned_until = 'infinity' where id = p_user;
  with gone as (delete from auth.sessions where user_id = p_user returning 1) select count(*) into v_sessions from gone;
  perform public.admin_audit('user_suspended', p_user, jsonb_build_object('reason', btrim(p_reason), 'sessions_ended', v_sessions), p_ip);
end;
$$;

create or replace function public.admin_unsuspend_user(p_user uuid, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = p_user for update;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  update public.profiles set suspended_at = null, suspended_reason = null where id = p_user;
  update auth.users set banned_until = null where id = p_user;
  perform public.admin_audit('user_unsuspended', p_user, '{}', p_ip);
end;
$$;

create or replace function public.admin_force_signout(p_user uuid, p_ip text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sessions integer;
begin
  if not public.is_support() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'use Settings to sign yourself out' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = p_user;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  with gone as (delete from auth.sessions where user_id = p_user returning 1) select count(*) into v_sessions from gone;
  perform public.admin_audit('user_signed_out', p_user, jsonb_build_object('sessions_ended', v_sessions), p_ip);
  return v_sessions;
end;
$$;

-- Deleting an auth user needs the service role, which only the worker holds, so this queues the same
-- account.delete job the user's own "delete account" button uses, owned by the target user.
create or replace function public.admin_delete_user(p_user uuid, p_ip text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_job uuid;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'use Settings to delete your own account' using errcode = '42501'; end if;
  select role into v_role from public.profiles where id = p_user;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  if v_role = 'admin' then
    raise exception 'change this admin''s role before deleting them' using errcode = '42501';
  end if;

  begin
    insert into public.jobs (user_id, type, payload, dedupe_key)
    values (p_user, 'account.delete', '{}', 'delete:' || p_user)
    returning id into v_job;
  exception when unique_violation then
    select id into v_job from public.jobs where dedupe_key = 'delete:' || p_user and status in ('queued', 'running');
  end;
  perform public.admin_audit('user_delete_requested', p_user, jsonb_build_object('job', v_job), p_ip);
  return v_job;
end;
$$;

revoke execute on function public.admin_list_users(text, integer, timestamptz, uuid) from public, anon;
revoke execute on function public.admin_get_user(uuid, text) from public, anon;
revoke execute on function public.admin_suspend_user(uuid, text, text) from public, anon;
revoke execute on function public.admin_unsuspend_user(uuid, text) from public, anon;
revoke execute on function public.admin_force_signout(uuid, text) from public, anon;
revoke execute on function public.admin_delete_user(uuid, text) from public, anon;
grant execute on function public.admin_list_users(text, integer, timestamptz, uuid) to authenticated;
grant execute on function public.admin_get_user(uuid, text) to authenticated;
grant execute on function public.admin_suspend_user(uuid, text, text) to authenticated;
grant execute on function public.admin_unsuspend_user(uuid, text) to authenticated;
grant execute on function public.admin_force_signout(uuid, text) to authenticated;
grant execute on function public.admin_delete_user(uuid, text) to authenticated;
