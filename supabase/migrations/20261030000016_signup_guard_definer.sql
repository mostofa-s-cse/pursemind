-- ---------------------------------------------------------------------------
-- Fix: every sign-up failed with "Database error saving new user" after migration 015.
-- The auth server inserts into auth.users as supabase_auth_admin, so guard_signup() ran as that role, which may not
-- execute public.signup_check() (execute is granted only to anon and authenticated). Same trap as migration 011:
-- triggers fired by the auth server need SECURITY DEFINER. The function only reads settings and raises; it takes no
-- input besides the row being inserted.
-- ---------------------------------------------------------------------------
alter function public.guard_signup() security definer;
