-- Account deletion runs as a worker job (only the worker holds the service role needed to delete an auth user).
-- 1. allow the new job type; 2. let a user's audit trail disappear with their account.
alter table public.jobs drop constraint jobs_type_check;
alter table public.jobs add constraint jobs_type_check
  check (type in ('notifications.sync', 'ai.insight', 'export.report', 'restore.backup', 'account.delete'));

alter table public.audit_log drop constraint audit_log_user_id_fkey;
alter table public.audit_log add constraint audit_log_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete cascade;

create or replace function public.enqueue_job(
  p_type text,
  p_payload jsonb default '{}',
  p_dedupe_key text default null,
  p_run_after timestamptz default now(),
  p_min_interval interval default null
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
  if p_type not in ('notifications.sync', 'ai.insight', 'export.report', 'restore.backup', 'account.delete') then
    raise exception 'unknown job type' using errcode = '22023';
  end if;

  if p_min_interval is not null then
    select id into v_id from public.jobs
     where user_id = v_uid and type = p_type and created_at > now() - p_min_interval
     order by created_at desc limit 1;
    if found then return v_id; end if;
  end if;

  select count(*) into v_queued from public.jobs where status = 'queued';
  if v_queued >= c_max_queue then raise exception 'overloaded' using errcode = 'P0001'; end if;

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
