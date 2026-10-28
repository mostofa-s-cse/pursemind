-- enqueue_job gains p_min_interval: "don't enqueue another job of this type for this user if one was created
-- within the interval; return that one instead". Lets a page load ask for a notification sync cheaply, without
-- creating a job per request.
drop function if exists public.enqueue_job(text, jsonb, text, timestamptz);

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
  if p_type not in ('notifications.sync', 'ai.insight', 'export.report', 'restore.backup') then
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

revoke execute on function public.enqueue_job(text, jsonb, text, timestamptz, interval) from public, anon;
grant execute on function public.enqueue_job(text, jsonb, text, timestamptz, interval) to authenticated;
