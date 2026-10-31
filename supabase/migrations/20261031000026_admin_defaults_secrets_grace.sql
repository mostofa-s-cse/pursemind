-- Admin: site-wide default language and theme, an encrypted AI key the server can read but never show again, and a
-- grace period (15 or 30 days) before an admin-deleted user is really removed, with a Restore in between.

-- ---------------------------------------------------------------------------
-- settings: two new keys
-- ---------------------------------------------------------------------------
alter table public.app_settings drop constraint app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('signup_policy', 'maintenance', 'features', 'ai_limits', 'rate_limits', 'announcement', 'blocklist', 'defaults', 'deletion'));

create or replace function public.public_settings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'signup_mode', coalesce((select value ->> 'mode' from public.app_settings where key = 'signup_policy'), 'open'),
    'maintenance', coalesce((select value from public.app_settings where key = 'maintenance'), '{}'::jsonb),
    'features', coalesce((select value from public.app_settings where key = 'features'), '{}'::jsonb),
    'ai_limits', coalesce((select value from public.app_settings where key = 'ai_limits'), '{}'::jsonb),
    'rate_limits', coalesce((select value from public.app_settings where key = 'rate_limits'), '{}'::jsonb),
    'announcement', coalesce((select value from public.app_settings where key = 'announcement'), '{}'::jsonb),
    'defaults', coalesce((select value from public.app_settings where key = 'defaults'), '{}'::jsonb)
  )
$$;

create or replace function public.admin_set_setting(p_key text, p_value jsonb, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb;
  v_el jsonb;
  v_name text;
  v_min int;
  v_max int;
  v_days numeric;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key is null or p_key not in ('signup_policy', 'maintenance', 'features', 'ai_limits', 'rate_limits', 'announcement', 'blocklist', 'defaults', 'deletion') then
    raise exception 'unknown setting' using errcode = '22023';
  end if;
  if p_value is null or jsonb_typeof(p_value) <> 'object' or octet_length(p_value::text) > 4000 then
    raise exception 'invalid value' using errcode = '22023';
  end if;

  -- Sign-up rules gate who can join, so they are checked here and not only in the web app.
  if p_key = 'signup_policy' then
    if coalesce(p_value ->> 'mode', '') not in ('open', 'closed', 'domains') then
      raise exception 'mode must be open, closed or domains' using errcode = '22023';
    end if;
    if p_value ? 'domains' and jsonb_typeof(p_value -> 'domains') <> 'array' then
      raise exception 'domains must be a list' using errcode = '22023';
    end if;
    if coalesce(jsonb_array_length(p_value -> 'domains'), 0) > 100 then
      raise exception 'domains must be a list of up to 100' using errcode = '22023';
    end if;
    if p_value ->> 'mode' = 'domains' and coalesce(jsonb_array_length(p_value -> 'domains'), 0) = 0 then
      raise exception 'add at least one domain or choose another mode' using errcode = '22023';
    end if;
  end if;
  if p_key in ('signup_policy', 'blocklist') then
    if (p_value ? 'domains' and jsonb_typeof(p_value -> 'domains') <> 'array') or (p_value ? 'emails' and jsonb_typeof(p_value -> 'emails') <> 'array') then
      raise exception 'domains and emails must be lists' using errcode = '22023';
    end if;
    for v_el in
      select e from jsonb_array_elements(coalesce(p_value -> 'domains', '[]'::jsonb)) e
      union all
      select e from jsonb_array_elements(coalesce(p_value -> 'emails', '[]'::jsonb)) e
    loop
      if jsonb_typeof(v_el) <> 'string' or v_el #>> '{}' <> lower(btrim(v_el #>> '{}')) or char_length(v_el #>> '{}') not between 3 and 254 then
        raise exception 'entries must be lowercase text of 3 to 254 characters' using errcode = '22023';
      end if;
    end loop;
    if p_key = 'blocklist' and (coalesce(jsonb_array_length(p_value -> 'emails'), 0) > 200 or coalesce(jsonb_array_length(p_value -> 'domains'), 0) > 100) then
      raise exception 'too many entries' using errcode = '22023';
    end if;
  end if;

  -- Rate limits protect the service from overload; a typo must not switch them off or lock everyone out, so the
  -- bounds are enforced here and not only in the web app. Brute-force tiers (sign-in, MFA, reset) are not settable.
  if p_key = 'rate_limits' then
    for v_name in select k from jsonb_object_keys(p_value) k loop
      v_min := null;
      select bounds.lo, bounds.hi into v_min, v_max from (values
        ('write_per_min', 10, 600),
        ('global_per_min', 60, 3000),
        ('export_per_hour', 1, 200),
        ('restore_per_hour', 1, 50)
      ) as bounds (name, lo, hi) where bounds.name = v_name;
      if v_min is null then
        raise exception 'unknown rate limit %', v_name using errcode = '22023';
      end if;
      if jsonb_typeof(p_value -> v_name) <> 'number'
         or (p_value ->> v_name)::numeric <> trunc((p_value ->> v_name)::numeric)
         or (p_value ->> v_name)::numeric not between v_min and v_max then
        raise exception '% must be a whole number from % to %', v_name, v_min, v_max using errcode = '22023';
      end if;
    end loop;
  end if;

  -- Site-wide defaults and the deletion grace period are closed sets, checked here and not only in the web app.
  if p_key = 'defaults' then
    if exists (select 1 from jsonb_object_keys(p_value) k where k not in ('language', 'theme')) then
      raise exception 'unknown default' using errcode = '22023';
    end if;
    if p_value ? 'language' and coalesce(p_value ->> 'language', '') not in ('en', 'bn') then
      raise exception 'language must be en or bn' using errcode = '22023';
    end if;
    if p_value ? 'theme' and coalesce(p_value ->> 'theme', '') not in ('light', 'dark', 'system') then
      raise exception 'theme must be light, dark or system' using errcode = '22023';
    end if;
  end if;
  if p_key = 'deletion' then
    v_days := null;
    if jsonb_typeof(p_value -> 'grace_days') = 'number' then v_days := (p_value ->> 'grace_days')::numeric; end if;
    if exists (select 1 from jsonb_object_keys(p_value) k where k <> 'grace_days') or v_days is null or v_days not in (15, 30) then
      raise exception 'grace_days must be 15 or 30' using errcode = '22023';
    end if;
  end if;

  select value into v_old from public.app_settings where key = p_key;
  insert into public.app_settings (key, value, updated_by) values (p_key, p_value, auth.uid())
    on conflict (key) do update set value = excluded.value, updated_at = now(), updated_by = excluded.updated_by;

  -- Small values are logged in full; big ones only by size, and the blocklist never (it is a list of people).
  perform public.admin_audit('setting_changed', null,
    case when p_key = 'blocklist' or octet_length(p_value::text) + coalesce(octet_length(v_old::text), 0) > 1500
         then jsonb_build_object('key', p_key, 'bytes', octet_length(p_value::text))
         else jsonb_build_object('key', p_key, 'from', v_old, 'to', p_value) end,
    p_ip);
end;
$$;

-- ---------------------------------------------------------------------------
-- secrets: AES-GCM ciphertext made by the web app with a key only the server environment holds. The table has no
-- policy and no grant, so API roles reach it only through the functions below. The ciphertext is of no use without
-- the server's key; the admin screen only ever learns the last four characters.
-- ---------------------------------------------------------------------------
create table public.app_secrets (
  name text primary key check (name in ('anthropic_api_key')),
  ciphertext text not null check (char_length(ciphertext) between 20 and 2000),
  last4 text not null check (char_length(last4) = 4),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
-- Deny-all on purpose (even for admins: they only see the last four characters, through admin_secret_status()).
-- The is_admin() part never decides anything; it is there so the RLS test's rule (every policy checks who is asking) holds.
create policy app_secrets_no_access on public.app_secrets for all to authenticated using (false and public.is_admin()) with check (false and public.is_admin());

create or replace function public.admin_set_secret(p_name text, p_cipher text, p_last4 text, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_name is null or p_name <> 'anthropic_api_key' then raise exception 'unknown secret' using errcode = '22023'; end if;
  insert into public.app_secrets (name, ciphertext, last4, updated_by) values (p_name, p_cipher, p_last4, auth.uid())
    on conflict (name) do update set ciphertext = excluded.ciphertext, last4 = excluded.last4, updated_at = now(), updated_by = excluded.updated_by;
  perform public.admin_audit('secret_changed', null, jsonb_build_object('name', p_name, 'last4', p_last4), p_ip);
end;
$$;

create or replace function public.admin_clear_secret(p_name text, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.app_secrets where name = p_name;
  perform public.admin_audit('secret_cleared', null, jsonb_build_object('name', p_name), p_ip);
end;
$$;

-- Which secrets are set, never their value.
create or replace function public.admin_secret_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(name, jsonb_build_object('last4', last4, 'updated_at', updated_at, 'updated_by', updated_by)) from public.app_secrets), '{}'::jsonb);
end;
$$;

-- Server-side read of the ciphertext (signed-in users, because the AI routes run as the user). Not for anon.
create or replace function public.get_secret_cipher(p_name text)
returns text
language sql
stable
security definer
set search_path = ''
as $$ select ciphertext from public.app_secrets where name = p_name $$;

revoke execute on function public.admin_set_secret(text, text, text, text) from public, anon;
revoke execute on function public.admin_clear_secret(text, text) from public, anon;
revoke execute on function public.admin_secret_status() from public, anon;
revoke execute on function public.get_secret_cipher(text) from public, anon;
grant execute on function public.admin_set_secret(text, text, text, text) to authenticated;
grant execute on function public.admin_clear_secret(text, text) to authenticated;
grant execute on function public.admin_secret_status() to authenticated;
grant execute on function public.get_secret_cipher(text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- deletion with a grace period
-- ---------------------------------------------------------------------------
alter table public.profiles add column deletion_scheduled_at timestamptz, add column deletion_purge_at timestamptz;
-- (users cannot write these: only the columns listed in migration 013's grant are writable)

drop function public.admin_delete_user(uuid, text);

-- Suspends the person at once (no sign-in, sessions ended) and fixes the day the account is really removed.
create or replace function public.admin_schedule_user_deletion(p_user uuid, p_ip text default null)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_days integer;
  v_purge timestamptz;
  v_sessions integer;
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'use Settings to delete your own account' using errcode = '42501'; end if;
  select role into v_role from public.profiles where id = p_user for update;
  if not found then raise exception 'user not found' using errcode = 'P0002'; end if;
  if v_role = 'admin' then
    raise exception 'change this admin''s role before deleting them' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = p_user and deletion_purge_at is not null) then
    raise exception 'deletion is already scheduled' using errcode = '22023';
  end if;

  select coalesce((select (value ->> 'grace_days')::integer from public.app_settings where key = 'deletion'), 30) into v_days;
  v_purge := now() + make_interval(days => v_days);
  update public.profiles
    set deletion_scheduled_at = now(), deletion_purge_at = v_purge,
        suspended_at = coalesce(suspended_at, now()), suspended_reason = coalesce(suspended_reason, 'Scheduled for deletion')
    where id = p_user;
  update auth.users set banned_until = 'infinity' where id = p_user;
  with gone as (delete from auth.sessions where user_id = p_user returning 1) select count(*) into v_sessions from gone;
  perform public.admin_audit('user_delete_scheduled', p_user, jsonb_build_object('purge_at', v_purge, 'grace_days', v_days, 'sessions_ended', v_sessions), p_ip);
  return v_purge;
end;
$$;

-- Cancels a scheduled deletion and lets the person sign in again. Too late once the removal job has started.
create or replace function public.admin_restore_user(p_user uuid, p_ip text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  perform 1 from public.profiles where id = p_user and deletion_purge_at is not null for update;
  if not found then raise exception 'no deletion is scheduled for this user' using errcode = 'P0002'; end if;
  if exists (select 1 from public.jobs where dedupe_key = 'delete:' || p_user and status in ('queued', 'running')) then
    raise exception 'deletion has already started and cannot be undone' using errcode = '22023';
  end if;
  update public.profiles set deletion_scheduled_at = null, deletion_purge_at = null, suspended_at = null, suspended_reason = null where id = p_user;
  update auth.users set banned_until = null where id = p_user;
  perform public.admin_audit('user_delete_cancelled', p_user, '{}', p_ip);
end;
$$;

-- Lifting a suspension must not quietly undo a scheduled deletion: use Restore for that.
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
  if exists (select 1 from public.profiles where id = p_user and deletion_purge_at is not null) then
    raise exception 'this user is scheduled for deletion: restore them instead' using errcode = '22023';
  end if;
  update public.profiles set suspended_at = null, suspended_reason = null where id = p_user;
  update auth.users set banned_until = null where id = p_user;
  perform public.admin_audit('user_unsuspended', p_user, '{}', p_ip);
end;
$$;

-- Daily: queue the removal job (the same account.delete job the worker already runs) for accounts past their day.
create or replace function public.purge_due_deletions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_count integer := 0;
begin
  for r in select id from public.profiles where deletion_purge_at is not null and deletion_purge_at <= now() loop
    begin
      insert into public.jobs (user_id, type, payload, dedupe_key) values (r.id, 'account.delete', '{}', 'delete:' || r.id);
      v_count := v_count + 1;
    exception when unique_violation then null;
    end;
  end loop;
  return v_count;
end;
$$;

-- When a user is deleted, who and when is still known: when the grace period ends, the profile is gone.
create or replace function public.admin_get_deletion(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_support() then raise exception 'forbidden' using errcode = '42501'; end if;
  return (select jsonb_build_object('scheduled_at', deletion_scheduled_at, 'purge_at', deletion_purge_at) from public.profiles where id = p_user);
end;
$$;

revoke execute on function public.admin_schedule_user_deletion(uuid, text) from public, anon;
revoke execute on function public.admin_restore_user(uuid, text) from public, anon;
revoke execute on function public.admin_unsuspend_user(uuid, text) from public, anon;
revoke execute on function public.purge_due_deletions() from public, anon, authenticated;
revoke execute on function public.admin_get_deletion(uuid) from public, anon;
grant execute on function public.admin_schedule_user_deletion(uuid, text) to authenticated;
grant execute on function public.admin_restore_user(uuid, text) to authenticated;
grant execute on function public.admin_unsuspend_user(uuid, text) to authenticated;
grant execute on function public.admin_get_deletion(uuid) to authenticated;
grant execute on function public.purge_due_deletions() to service_role;

do $$
begin
  perform cron.schedule('hisabai-purge-deleted-users', '23 3 * * *', $cron$select public.purge_due_deletions()$cron$);
exception when others then
  raise notice 'pg_cron not available (%): run purge_due_deletions() from the worker scheduler', sqlerrm;
end;
$$;
