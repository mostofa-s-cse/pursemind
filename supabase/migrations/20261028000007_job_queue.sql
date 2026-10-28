-- Phase 3: durable job queue (Postgres table + FOR UPDATE SKIP LOCKED), scheduled recurring tick.
--
-- Why a table and not pgmq: job status must be readable by the user (progress, errors), enqueue must be
-- transactional with business writes, and per-user caps and dedupe are ordinary constraints. One table does
-- all of that with no extension. Workers claim with SKIP LOCKED, hold a lease, and extend it with heartbeats;
-- an expired lease puts the job back in the queue (at-least-once delivery, so every handler is idempotent).

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete cascade, -- null = system job
  type text not null check (type in ('notifications.sync', 'ai.insight', 'export.report', 'restore.backup')),
  status text not null default 'queued' check (status in ('queued', 'running', 'succeeded', 'failed')),
  payload jsonb not null default '{}' check (octet_length(payload::text) <= 65536),
  result jsonb,
  error text,
  attempts integer not null default 0,
  max_attempts integer not null default 3 check (max_attempts between 1 and 10),
  run_after timestamptz not null default now(),
  locked_by text,
  lease_expires_at timestamptz,
  dedupe_key text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

-- the hot path: "next runnable job"
create index jobs_claim_idx on public.jobs (run_after, created_at) where status = 'queued';
create index jobs_user_idx on public.jobs (user_id, created_at desc);
create index jobs_lease_idx on public.jobs (lease_expires_at) where status = 'running';
create index jobs_finished_idx on public.jobs (finished_at) where finished_at is not null;
-- at most one active job per dedupe key (e.g. one notification sync per user per window)
create unique index jobs_dedupe_idx on public.jobs (dedupe_key) where dedupe_key is not null and status in ('queued', 'running');

alter table public.jobs enable row level security;
create policy jobs_read_own on public.jobs for select to authenticated using (user_id = (select auth.uid()));
revoke insert, update, delete on public.jobs from authenticated;

-- ---------------------------------------------------------------------------
-- enqueue: the only way a user creates a job. Enforces type allowlist, per-user caps, load shedding.
-- ---------------------------------------------------------------------------
create or replace function public.enqueue_job(
  p_type text,
  p_payload jsonb default '{}',
  p_dedupe_key text default null,
  p_run_after timestamptz default now()
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_active_same integer;
  v_active_all integer;
  v_queued integer;
  c_max_queue constant integer := 2000;
begin
  if v_uid is null then raise exception 'not authenticated' using errcode = '28000'; end if;
  if p_type not in ('notifications.sync', 'ai.insight', 'export.report', 'restore.backup') then
    raise exception 'unknown job type' using errcode = '22023';
  end if;

  -- load shedding: when the backlog is deep, refuse new work instead of letting the queue grow without bound
  select count(*) into v_queued from public.jobs where status = 'queued';
  if v_queued >= c_max_queue then raise exception 'overloaded' using errcode = 'P0001'; end if;

  -- per-user caps keep one tenant from monopolising workers
  select count(*) filter (where type = p_type), count(*)
    into v_active_same, v_active_all
    from public.jobs where user_id = v_uid and status in ('queued', 'running');
  if v_active_same >= 2 or v_active_all >= 6 then raise exception 'too many active jobs' using errcode = 'P0002'; end if;

  begin
    insert into public.jobs (user_id, type, payload, dedupe_key, run_after)
    values (v_uid, p_type, coalesce(p_payload, '{}'), p_dedupe_key, p_run_after)
    returning id into v_id;
  exception when unique_violation then
    select id into v_id from public.jobs
      where dedupe_key = p_dedupe_key and status in ('queued', 'running') and user_id = v_uid;
    if v_id is null then raise; end if;
  end;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- worker API (service_role only)
-- ---------------------------------------------------------------------------
create or replace function public.claim_jobs(p_worker text, p_limit integer default 5, p_lease_seconds integer default 120)
returns setof public.jobs
language sql
security definer
set search_path = ''
as $$
  update public.jobs j
     set status = 'running',
         attempts = j.attempts + 1,
         locked_by = p_worker,
         lease_expires_at = now() + make_interval(secs => p_lease_seconds),
         started_at = coalesce(j.started_at, now()),
         error = null
   where j.id in (
     select id from public.jobs
      where status = 'queued' and run_after <= now()
      order by run_after, created_at
      limit greatest(p_limit, 0)
      for update skip locked
   )
  returning j.*;
$$;

create or replace function public.heartbeat_job(p_id uuid, p_worker text, p_lease_seconds integer default 120)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.jobs set lease_expires_at = now() + make_interval(secs => p_lease_seconds)
     where id = p_id and locked_by = p_worker and status = 'running'
    returning 1
  ) select exists (select 1 from u);
$$;

create or replace function public.complete_job(p_id uuid, p_worker text, p_result jsonb default null)
returns boolean
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.jobs
       set status = 'succeeded', result = p_result, finished_at = now(), locked_by = null, lease_expires_at = null
     where id = p_id and locked_by = p_worker and status = 'running'
    returning 1
  ) select exists (select 1 from u);
$$;

-- Retry with exponential backoff (+ jitter) until max_attempts, then fail for good ("dead letter":
-- status = 'failed' and attempts = max_attempts). Non-retryable errors fail immediately.
create or replace function public.fail_job(p_id uuid, p_worker text, p_error text, p_retryable boolean default true)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  j public.jobs;
begin
  select * into j from public.jobs where id = p_id and locked_by = p_worker and status = 'running' for update;
  if not found then return 'ignored'; end if;

  if p_retryable and j.attempts < j.max_attempts then
    update public.jobs
       set status = 'queued', error = left(p_error, 1000), locked_by = null, lease_expires_at = null,
           run_after = now() + make_interval(secs => (power(2, j.attempts) * 10) + random() * 5)
     where id = p_id;
    return 'retry';
  end if;

  update public.jobs
     set status = 'failed', error = left(p_error, 1000), finished_at = now(), locked_by = null, lease_expires_at = null
   where id = p_id;
  return 'failed';
end;
$$;

-- A worker that died leaves a lease behind; put its jobs back (or fail them if out of attempts).
create or replace function public.reap_expired_jobs()
returns integer
language sql
security definer
set search_path = ''
as $$
  with u as (
    update public.jobs
       set status = case when attempts < max_attempts then 'queued' else 'failed' end,
           error = 'worker lease expired',
           finished_at = case when attempts < max_attempts then null else now() end,
           locked_by = null, lease_expires_at = null,
           run_after = now()
     where status = 'running' and lease_expires_at < now()
    returning 1
  ) select count(*)::integer from u;
$$;

create or replace function public.cleanup_jobs(p_keep interval default interval '7 days')
returns integer
language sql
security definer
set search_path = ''
as $$
  with d as (delete from public.jobs where finished_at < now() - p_keep returning 1) select count(*)::integer from d;
$$;

-- Backlog metrics for health checks and alerts. Numbers only, safe to expose.
create or replace function public.queue_depth()
returns table (queued integer, running integer, oldest_queued_seconds integer, failed_last_hour integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(*) filter (where status = 'queued')::integer,
    count(*) filter (where status = 'running')::integer,
    coalesce(extract(epoch from now() - min(created_at) filter (where status = 'queued' and run_after <= now())), 0)::integer,
    count(*) filter (where status = 'failed' and finished_at > now() - interval '1 hour')::integer
  from public.jobs;
$$;

-- ---------------------------------------------------------------------------
-- recurring transactions: a per-user core plus a batch for the scheduler.
-- process_recurring() (called on page load today) keeps working as a thin wrapper.
-- ---------------------------------------------------------------------------
create or replace function public.process_recurring_for(p_user uuid, p_today date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recurring_transactions;
  v_count integer := 0;
begin
  for r in
    select * from public.recurring_transactions
    where user_id = p_user and is_active and next_run_date <= p_today
    for update skip locked
  loop
    while r.next_run_date <= p_today and (r.end_date is null or r.next_run_date <= r.end_date) loop
      insert into public.transactions (user_id, account_id, type, amount, category_id, description, transaction_date, recurring_id)
      values (p_user, r.account_id, r.type, r.amount, r.category_id, r.description, r.next_run_date, r.id);
      v_count := v_count + 1;

      r.next_run_date := case r.frequency
        when 'daily'   then r.next_run_date + r.interval_count
        when 'weekly'  then r.next_run_date + 7 * r.interval_count
        when 'monthly' then (r.next_run_date + make_interval(months => r.interval_count))::date
        else                (r.next_run_date + make_interval(years => r.interval_count))::date
      end;
    end loop;

    update public.recurring_transactions
       set next_run_date = r.next_run_date,
           is_active = is_active and (r.end_date is null or r.next_run_date <= r.end_date)
     where id = r.id;
  end loop;
  return v_count;
end;
$$;

create or replace function public.process_recurring(p_today date default (now() at time zone 'Asia/Dhaka')::date)
returns integer
language sql
security definer
set search_path = ''
as $$
  select case when auth.uid() is null then 0 else public.process_recurring_for(auth.uid(), p_today) end;
$$;

-- Scheduler entry point: every user with something due. Idempotent and safe to run concurrently
-- (rows are locked with SKIP LOCKED, and a processed rule's next_run_date has moved on).
create or replace function public.process_recurring_all(p_today date default (now() at time zone 'Asia/Dhaka')::date)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  u uuid;
  v_total integer := 0;
begin
  for u in select distinct user_id from public.recurring_transactions where is_active and next_run_date <= p_today loop
    v_total := v_total + public.process_recurring_for(u, p_today);
  end loop;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------------
-- privileges. New functions are executable by anon/authenticated by default in Supabase, so be explicit.
-- ---------------------------------------------------------------------------
revoke execute on function public.enqueue_job(text, jsonb, text, timestamptz) from public, anon;
grant execute on function public.enqueue_job(text, jsonb, text, timestamptz) to authenticated;

revoke execute on function public.claim_jobs(text, integer, integer) from public, anon, authenticated;
revoke execute on function public.heartbeat_job(uuid, text, integer) from public, anon, authenticated;
revoke execute on function public.complete_job(uuid, text, jsonb) from public, anon, authenticated;
revoke execute on function public.fail_job(uuid, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.reap_expired_jobs() from public, anon, authenticated;
revoke execute on function public.cleanup_jobs(interval) from public, anon, authenticated;
revoke execute on function public.process_recurring_for(uuid, date) from public, anon, authenticated;
revoke execute on function public.process_recurring_all(date) from public, anon, authenticated;
grant execute on function public.claim_jobs(text, integer, integer) to service_role;
grant execute on function public.heartbeat_job(uuid, text, integer) to service_role;
grant execute on function public.complete_job(uuid, text, jsonb) to service_role;
grant execute on function public.fail_job(uuid, text, text, boolean) to service_role;
grant execute on function public.reap_expired_jobs() to service_role;
grant execute on function public.cleanup_jobs(interval) to service_role;
grant execute on function public.process_recurring_all(date) to service_role;

revoke execute on function public.process_recurring(date) from public, anon;
grant execute on function public.process_recurring(date) to authenticated;
revoke execute on function public.queue_depth() from public;
grant execute on function public.queue_depth() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- schedules (pg_cron). Skipped with a notice where the extension can't be enabled.
-- ---------------------------------------------------------------------------
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('hisabai-recurring-tick', '*/10 * * * *', $cron$select public.process_recurring_all()$cron$);
  perform cron.schedule('hisabai-reap-jobs', '* * * * *', $cron$select public.reap_expired_jobs()$cron$);
  perform cron.schedule('hisabai-cleanup-jobs', '17 3 * * *', $cron$select public.cleanup_jobs()$cron$);
exception when others then
  raise notice 'pg_cron not available (%): schedules skipped; run the worker scheduler or enable pg_cron', sqlerrm;
end;
$$;
