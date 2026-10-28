-- ---------------------------------------------------------------------------
-- Platform settings (phase 3 of docs/ADMIN_PLAN.md).
-- One row per setting. The table itself is admin-only. Anyone (including the signed-out web app, which only has the
-- publishable key) can read the *non-secret* effective settings through public_settings(); the blocklist and the
-- domain allowlist never leave the database. Sign-up rules are enforced by a trigger on auth.users, because the
-- auth server's /signup endpoint is public and would otherwise bypass anything done in the web app.
-- ---------------------------------------------------------------------------

create table public.app_settings (
  key text primary key check (key in ('signup_policy', 'maintenance', 'features', 'ai_limits', 'announcement', 'blocklist')),
  value jsonb not null check (jsonb_typeof(value) = 'object' and octet_length(value::text) <= 4000),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
alter table public.app_settings enable row level security;
create policy app_settings_admin_read on public.app_settings for select to authenticated
  using ((select public.is_admin()));
revoke all on public.app_settings from authenticated, anon;
grant select on public.app_settings to authenticated;

-- ---------------------------------------------------------------------------
-- reads
-- ---------------------------------------------------------------------------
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
    'announcement', coalesce((select value from public.app_settings where key = 'announcement'), '{}'::jsonb)
  )
$$;
revoke execute on function public.public_settings() from public;
grant execute on function public.public_settings() to anon, authenticated;

-- 'ok', 'closed' (sign-ups are off) or 'not_allowed' (domain not on the allowlist, or the email/domain is blocked).
create or replace function public.signup_check(p_email text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_domain text := split_part(lower(btrim(coalesce(p_email, ''))), '@', 2);
  v_policy jsonb := coalesce((select value from public.app_settings where key = 'signup_policy'), '{}'::jsonb);
  v_block jsonb := coalesce((select value from public.app_settings where key = 'blocklist'), '{}'::jsonb);
  v_mode text := coalesce(v_policy ->> 'mode', 'open');
begin
  if v_mode = 'closed' then return 'closed'; end if;
  if v_mode = 'domains' and not (coalesce(v_policy -> 'domains', '[]'::jsonb) ? v_domain) then return 'not_allowed'; end if;
  if coalesce(v_block -> 'emails', '[]'::jsonb) ? v_email or coalesce(v_block -> 'domains', '[]'::jsonb) ? v_domain then
    return 'not_allowed';
  end if;
  return 'ok';
end;
$$;
revoke execute on function public.signup_check(text) from public;
grant execute on function public.signup_check(text) to anon, authenticated;

-- The same rules, enforced where nothing can route around them.
create or replace function public.guard_signup()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if public.signup_check(new.email) <> 'ok' then
    raise exception 'sign-ups are not allowed for this address' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke execute on function public.guard_signup() from public, anon, authenticated;
create trigger auth_users_signup_guard before insert on auth.users
  for each row execute function public.guard_signup();

-- ---------------------------------------------------------------------------
-- admin functions
-- ---------------------------------------------------------------------------
create or replace function public.admin_get_settings()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_object_agg(key, jsonb_build_object('value', value, 'updated_at', updated_at, 'updated_by', updated_by)) from public.app_settings), '{}'::jsonb);
end;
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
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key is null or p_key not in ('signup_policy', 'maintenance', 'features', 'ai_limits', 'announcement', 'blocklist') then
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

revoke execute on function public.admin_get_settings() from public, anon;
revoke execute on function public.admin_set_setting(text, jsonb, text) from public, anon;
grant execute on function public.admin_get_settings() to authenticated;
grant execute on function public.admin_set_setting(text, jsonb, text) to authenticated;
