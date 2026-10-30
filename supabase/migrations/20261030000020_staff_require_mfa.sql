-- ---------------------------------------------------------------------------
-- Staff powers need two-step sign-in at the database too (docs/SECURITY_PLAN.md task 4).
-- The app already refuses admin pages and actions without it, but someone holding an admin's password could call the
-- admin_* functions straight through the API with a password-only (aal1) token. is_admin() and is_support() now also
-- require the session to have passed a second factor (`aal` = 'aal2' in the JWT), so every admin function, policy and
-- check built on them refuses such a token. Owner-run scripts use the service role and are unaffected.
-- ---------------------------------------------------------------------------
create or replace function public.session_is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal', 'aal1') = 'aal2'
$$;
revoke execute on function public.session_is_aal2() from public, anon;
grant execute on function public.session_is_aal2() to authenticated;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.session_is_aal2()
     and coalesce((select p.role = 'admin' and p.suspended_at is null from public.profiles p where p.id = (select auth.uid())), false)
$$;

create or replace function public.is_support()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.session_is_aal2()
     and coalesce((select p.role in ('support', 'admin') and p.suspended_at is null from public.profiles p where p.id = (select auth.uid())), false)
$$;
