-- Recurring transactions are now posted by the worker (and by the app right after a rule is saved), because the
-- amounts are encrypted and Postgres cannot copy them. The worker only needs to know WHICH users have something due.
-- process_recurring* and the other SQL that read plaintext amounts are dropped in migration 029.
create or replace function public.recurring_due_users(p_today date default (now() at time zone 'Asia/Dhaka')::date)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct user_id from public.recurring_transactions where is_active and next_run_date <= p_today;
$$;
revoke execute on function public.recurring_due_users(date) from public, anon, authenticated;
grant execute on function public.recurring_due_users(date) to service_role;
