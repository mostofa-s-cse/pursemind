-- Supabase's default grants give `authenticated` TRUNCATE, REFERENCES and TRIGGER on every table. TRUNCATE ignores
-- row level security, so it would let any signed-in database session wipe every user's rows. The API never needs
-- these three; keep only the row-level verbs RLS can police.
revoke truncate, references, trigger on all tables in schema public from authenticated, anon;
alter default privileges in schema public revoke truncate, references, trigger on tables from authenticated, anon;
alter default privileges for role postgres in schema public revoke truncate, references, trigger on tables from authenticated, anon;
