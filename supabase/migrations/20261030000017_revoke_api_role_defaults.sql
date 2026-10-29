-- ---------------------------------------------------------------------------
-- Newer Supabase images (seen with CLI 2.122) grant anon and service_role every privilege on new tables in
-- public by default. Our design never relied on those grants: anon reads only through public_settings(),
-- signup_check() and the health/queue functions, and the worker (service role) works only through
-- SECURITY DEFINER functions and Storage. The RLS and queue SQL tests assert exactly that, so remove the
-- defaults explicitly instead of depending on whichever image created the database.
-- Row level security still applies to authenticated; anon had no policies, so nothing was readable, but a
-- grant that RLS has to catch is one mistake away from a leak.
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, service_role;
revoke all on all sequences in schema public from anon, service_role;
alter default privileges in schema public revoke all on tables from anon, service_role;
alter default privileges in schema public revoke all on sequences from anon, service_role;
alter default privileges for role postgres in schema public revoke all on tables from anon, service_role;
alter default privileges for role postgres in schema public revoke all on sequences from anon, service_role;
