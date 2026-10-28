-- Rate limiting moved to Redis (src/lib/security/rate-limit.ts); the DB-backed limiter is dead code.
drop function if exists public.check_rate_limit(text, integer, integer);
drop table if exists public.rate_limits;

-- Query statistics for finding slow statements. Already on in Supabase hosted; this makes local/CI match.
-- Inspect with: select calls, round(mean_exec_time::numeric, 2) mean_ms, query from extensions.pg_stat_statements order by total_exec_time desc limit 20;
create extension if not exists pg_stat_statements with schema extensions;
