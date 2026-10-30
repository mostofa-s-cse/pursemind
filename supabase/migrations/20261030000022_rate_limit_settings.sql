-- Admin-editable rate limits: write, global, export and restore (the tiers that tune capacity). Sign-in, MFA and
-- password-reset limits stay fixed in code on purpose. Values are bounds-checked in admin_set_setting.

alter table public.app_settings drop constraint app_settings_key_check;
alter table public.app_settings add constraint app_settings_key_check
  check (key in ('signup_policy', 'maintenance', 'features', 'ai_limits', 'rate_limits', 'announcement', 'blocklist'));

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
    'announcement', coalesce((select value from public.app_settings where key = 'announcement'), '{}'::jsonb)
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
begin
  if not public.is_admin() then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_key is null or p_key not in ('signup_policy', 'maintenance', 'features', 'ai_limits', 'rate_limits', 'announcement', 'blocklist') then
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
