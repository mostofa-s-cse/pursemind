-- Job queue contract tests. Runs against a local database inside a transaction that is rolled back.
-- Usage: docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/queue.test.sql
-- Each check prints PASS/FAIL; the script ends with a summary and fails the run if anything failed.
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;

insert into auth.users (id, email) values ('aaaaaaaa-0000-0000-0000-00000000000a', 'qa@test.local'), ('bbbbbbbb-0000-0000-0000-00000000000b', 'qb@test.local');
delete from public.jobs;

-- ---- as user A: enqueue ---------------------------------------------------
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-00000000000a', true);
select public.enqueue_job('ai.insight', '{"kind":"forecast"}') as job_a \gset
select pg_temp.check('enqueue returns a queued job', (select status = 'queued' and user_id = 'aaaaaaaa-0000-0000-0000-00000000000a' from public.jobs where id = :'job_a'));
select public.enqueue_job('notifications.sync', '{}', 'dedupe-1') as d1 \gset
select public.enqueue_job('notifications.sync', '{}', 'dedupe-1') as d2 \gset
select pg_temp.check('same dedupe key returns the same job', :'d1' = :'d2');
select pg_temp.check('dedupe created one row', (select count(*) = 1 from public.jobs where dedupe_key = 'dedupe-1'));

-- min interval: a second request inside the window returns the existing job instead of creating one
select public.enqueue_job('ai.insight', '{}', null, now(), interval '15 minutes') as mi1 \gset
select pg_temp.check('min_interval returns the job created within the window', :'mi1' = :'job_a');
select pg_temp.check('min_interval created no extra rows', (select count(*) = 1 from public.jobs where type = 'ai.insight'));

-- per-user caps: 2 active per type
select public.enqueue_job('export.report', '{}') \gset
select public.enqueue_job('export.report', '{}') \gset
do $$ begin
  perform public.enqueue_job('export.report', '{}');
  perform pg_temp.check('third active job of a type is refused', false);
exception when sqlstate 'P0002' then perform pg_temp.check('third active job of a type is refused', true); end $$;

do $$ begin
  perform public.enqueue_job('system.bogus', '{}');
  perform pg_temp.check('unknown job type is refused', false);
exception when sqlstate '22023' then perform pg_temp.check('unknown job type is refused', true); end $$;

-- ---- as user B: isolation -------------------------------------------------
select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-0000-0000-00000000000b', true);
select pg_temp.check('user B cannot see user A jobs', (select count(*) = 0 from public.jobs));
do $$ begin insert into public.jobs (user_id, type) values ('bbbbbbbb-0000-0000-0000-00000000000b', 'ai.insight'); perform pg_temp.check('clients cannot insert jobs directly', false);
exception when insufficient_privilege then perform pg_temp.check('clients cannot insert jobs directly', true); end $$;
do $$ begin update public.jobs set status = 'succeeded'; perform pg_temp.check('clients cannot update jobs', false);
exception when insufficient_privilege then perform pg_temp.check('clients cannot update jobs', true); end $$;
do $$ begin perform * from public.claim_jobs('hacker', 5); perform pg_temp.check('clients cannot claim jobs', false);
exception when insufficient_privilege then perform pg_temp.check('clients cannot claim jobs', true); end $$;

-- ---- anon -----------------------------------------------------------------
reset role; set local role anon;
do $$ begin perform public.enqueue_job('ai.insight'); perform pg_temp.check('anon cannot enqueue', false);
exception when insufficient_privilege then perform pg_temp.check('anon cannot enqueue', true); end $$;
select pg_temp.check('anon can read queue_depth (numbers only)', (select count(*) = 1 from public.queue_depth()));

-- ---- as the worker (service role: function access only, no table grants) -----------------
reset role; set local role service_role;
select count(*) as claimed from public.claim_jobs('w1', 10, 60) \gset
select count(*) as second_claim from public.claim_jobs('w2', 10, 60) \gset
select public.complete_job(:'job_a', 'w2', '{}') as wrong_complete \gset
select public.complete_job(:'job_a', 'w1', '{"ok":true}') as right_complete \gset
select public.complete_job(:'job_a', 'w1', '{}') as twice_complete \gset
reset role;
select pg_temp.check('worker claims all runnable jobs', :claimed = 4);
select pg_temp.check('claimed jobs are running with a lease and attempt 1', (select count(*) = 3 from public.jobs where status = 'running' and locked_by = 'w1' and attempts = 1 and lease_expires_at > now()));
select pg_temp.check('a second worker gets nothing (no double delivery)', :second_claim = 0);
select pg_temp.check('wrong worker cannot complete a job', :'wrong_complete' = 'f');
select pg_temp.check('owner completes the job', :'right_complete' = 't');
select pg_temp.check('completed job is succeeded with a result', (select status = 'succeeded' and result = '{"ok":true}' and finished_at is not null from public.jobs where id = :'job_a'));
select pg_temp.check('completing twice is a no-op', :'twice_complete' = 'f');
select pg_temp.check('service_role has no direct table access (least privilege)', not has_table_privilege('service_role', 'public.jobs', 'select'));

-- retry with backoff
select id as retry_id from public.jobs where status = 'running' limit 1 \gset
set local role service_role;
select public.fail_job(:'retry_id', 'w1', 'boom', true) as retry_result \gset
select count(*) as early_claim from public.claim_jobs('w1', 10, 60) \gset
reset role;
select pg_temp.check('retryable failure re-queues', :'retry_result' = 'retry');
select pg_temp.check('retry is delayed (backoff) and keeps the error', (select status = 'queued' and run_after > now() + interval '5 seconds' and error = 'boom' from public.jobs where id = :'retry_id'));
select pg_temp.check('delayed job is not claimable yet', :early_claim = 0);
update public.jobs set run_after = now() where id = :'retry_id';
set local role service_role;
select id as reclaimed_id, attempts as reclaimed_attempts from public.claim_jobs('w1', 10, 60) where id = :'retry_id' \gset
reset role;
select pg_temp.check('after the delay it is claimable, attempts = 2', :reclaimed_attempts = 2);

-- exhausting attempts => failed (dead letter)
update public.jobs set attempts = max_attempts where id = :'retry_id';
set local role service_role;
select public.fail_job(:'retry_id', 'w1', 'still broken', true) as dead_result \gset
reset role;
select pg_temp.check('out of attempts fails for good', :'dead_result' = 'failed');
select pg_temp.check('dead letter shape: failed with attempts = max', (select status = 'failed' and attempts = max_attempts from public.jobs where id = :'retry_id'));

-- non-retryable error
select id as nr_id from public.jobs where status = 'running' limit 1 \gset
set local role service_role;
select public.fail_job(:'nr_id', 'w1', 'bad input', false) as nr_result \gset
reset role;
select pg_temp.check('non-retryable error fails immediately', :'nr_result' = 'failed');

-- lease expiry
select id as lease_id from public.jobs where status = 'running' limit 1 \gset
update public.jobs set lease_expires_at = now() - interval '1 second' where id = :'lease_id';
set local role service_role;
select public.reap_expired_jobs() as reaped \gset
reset role;
select pg_temp.check('reaper revives jobs whose worker died', :reaped = 1);
select pg_temp.check('revived job is queued and claimable again', (select status = 'queued' and error = 'worker lease expired' from public.jobs where id = :'lease_id'));
set local role service_role;
select public.claim_jobs('w1', 10, 5) is not null as claimed_again \gset
select public.heartbeat_job(:'lease_id', 'w1', 60) as heartbeat_ok \gset
reset role;
select pg_temp.check('heartbeat extends a live lease', :'heartbeat_ok' = 't');

-- load shedding
reset role;
insert into public.jobs (user_id, type) select 'bbbbbbbb-0000-0000-0000-00000000000b', 'notifications.sync' from generate_series(1, 2000);
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-0000-0000-00000000000a', true);
do $$ begin perform public.enqueue_job('notifications.sync', '{}', 'shed-test'); perform pg_temp.check('deep backlog sheds new work', false);
exception when sqlstate 'P0001' then perform pg_temp.check('deep backlog sheds new work', sqlerrm = 'overloaded'); end $$;

-- ---- recurring batch ------------------------------------------------------
reset role;
delete from public.jobs;
insert into public.accounts (id, user_id, name, type, opening_balance) values ('cccccccc-0000-0000-0000-00000000000c', 'aaaaaaaa-0000-0000-0000-00000000000a', 'QA', 'bank', 1000);
insert into public.recurring_transactions (user_id, account_id, type, amount, description, frequency, start_date, next_run_date)
values ('aaaaaaaa-0000-0000-0000-00000000000a', 'cccccccc-0000-0000-0000-00000000000c', 'expense', 100, 'qa rent', 'monthly', date '2026-08-15', date '2026-08-15');
set local role service_role;
select pg_temp.check('batch creates every due occurrence (Aug, Sep, Oct)', public.process_recurring_all(date '2026-10-28') = 3);
select pg_temp.check('running the batch again creates nothing (idempotent)', public.process_recurring_all(date '2026-10-28') = 0);
reset role;
select pg_temp.check('exactly three charges were created (the balance is worked out by the app, not stored)', (select count(*) = 3 from public.transactions where account_id = 'cccccccc-0000-0000-0000-00000000000c'));
select pg_temp.check('rule moved to next month', (select next_run_date = date '2026-11-15' from public.recurring_transactions where description = 'qa rent'));

-- ---- privileges on every new function -------------------------------------
-- public_settings() and signup_check() are meant for the signed-out web app and return nothing secret (see admin-settings.test.sql)
select pg_temp.check('anon can execute only health(), queue_depth(), public_settings() and signup_check()',
  (select coalesce(array_agg(p.proname::text order by p.proname::text), '{}'::text[]) = array['health', 'public_settings', 'queue_depth', 'signup_check']
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')));

-- ---- summary --------------------------------------------------------------
select case when ok then 'PASS' else 'FAIL' end as result, name from results order by ok, name;
select count(*) filter (where ok) as passed, count(*) filter (where not ok) as failed from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'queue tests failed'; end if; end $$;
rollback;
