-- ---------------------------------------------------------------------------
-- Recorded consent (docs/SECURITY_PLAN.md task 1).
-- Each profile remembers which Terms/Privacy version the user accepted and when. Sign-up sets it from the user
-- metadata the sign-up form sends; later versions are accepted through accept_terms(). API roles cannot write these
-- columns directly: only the columns listed in migration 013's `grant update (...)` are writable by users.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column terms_version text check (terms_version ~ '^\d{4}-\d{2}-\d{2}$'),
  add column terms_accepted_at timestamptz;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_terms text := new.raw_user_meta_data ->> 'terms_version';
begin
  -- Ignore a malformed version instead of failing the sign-up; the app then asks for acceptance on first visit.
  if v_terms is not null and v_terms !~ '^\d{4}-\d{2}-\d{2}$' then
    v_terms := null;
  end if;
  insert into public.profiles (id, full_name, terms_version, terms_accepted_at)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)),
    v_terms,
    case when v_terms is not null then now() end
  );
  perform public.seed_default_categories(new.id);
  return new;
end;
$$;

-- The security log learns one more event.
alter table public.audit_log drop constraint audit_log_event_check;
alter table public.audit_log add constraint audit_log_event_check
  check (event in ('signup', 'login', 'logout_all', 'password_changed', 'export', 'backup_download', 'restore', 'terms_accepted'));

-- The signed-in user accepts a (new) Terms version. The time is the server's, never the client's.
create or replace function public.accept_terms(p_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_version is null or p_version !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'invalid version' using errcode = '22023';
  end if;
  update public.profiles set terms_version = p_version, terms_accepted_at = now() where id = auth.uid();
  perform public.write_audit('terms_accepted', null, null, jsonb_build_object('version', p_version));
end;
$$;
revoke execute on function public.accept_terms(text) from public, anon;
grant execute on function public.accept_terms(text) to authenticated;
