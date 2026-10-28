-- Phase 2: data-driven query performance (see docs/SYSTEM_DESIGN.md, "Measured results").
-- Benchmarked on 1M rows with a 100k-row heavy user; these target the queries that scaled with a user's history.

-- 1. Covering index: lets range aggregates (cashflow, category/account totals, trend) run as index-only scans.
create index transactions_user_date_cover_idx
  on public.transactions (user_id, transaction_date)
  include (type, amount, signed_amount, account_id, category_id);

-- 2. Net worth: balance at a month end = current balance - transactions after that month end.
--    Only the last N months of transactions are read, so cost no longer grows with total history.
create or replace function public.net_worth_by_month(p_months integer default 12)
returns table (month_end date, balance numeric)
language sql
stable
set search_path = ''
as $$
  with months as (
    select (date_trunc('month', (now() at time zone 'Asia/Dhaka')::date) - make_interval(months => g))::date as month_start
    from generate_series(greatest(p_months, 1) - 1, 0, -1) g
  ),
  current_total as (
    select coalesce(sum(a.current_balance), 0) as total
    from public.accounts a
    where a.user_id = (select auth.uid()) and a.is_active
  ),
  later as materialized (
    -- MATERIALIZED: otherwise Postgres inlines this into the per-month subquery and rescans it 12 times.
    -- activity by month, only for months that can sit after some month end in the window
    select date_trunc('month', t.transaction_date)::date as m, sum(t.signed_amount) as s
    from public.transactions t
    join public.accounts a on a.id = t.account_id
    where t.user_id = (select auth.uid())
      and a.is_active
      and t.transaction_date >= (select min(month_start) from months)
    group by 1
  )
  select
    (mo.month_start + interval '1 month' - interval '1 day')::date,
    (select total from current_total)
      - coalesce((select sum(l.s) from later l where l.m > mo.month_start), 0)
  from months mo
  order by 1;
$$;

-- 3. Balance history: opening balance = current balance - everything from p_from onward (no full-history scan).
create or replace function public.account_balance_history(p_account uuid, p_from date, p_to date)
returns table (day date, balance numeric)
language sql
stable
set search_path = ''
as $$
  with acc as (
    select a.current_balance
    from public.accounts a
    where a.id = p_account and a.user_id = (select auth.uid())
  ),
  since as (
    select coalesce(sum(t.signed_amount), 0) as s
    from public.transactions t
    where t.account_id = p_account and t.user_id = (select auth.uid()) and t.transaction_date >= p_from
  ),
  days as (
    select generate_series(p_from, p_to, interval '1 day')::date as d
  ),
  daily as (
    select t.transaction_date as d, sum(t.signed_amount) as s
    from public.transactions t
    where t.account_id = p_account
      and t.user_id = (select auth.uid())
      and t.transaction_date between p_from and p_to
    group by 1
  )
  select days.d, (acc.current_balance - since.s) + sum(coalesce(daily.s, 0)) over (order by days.d)
  from days
  left join daily on daily.d = days.d
  cross join acc
  cross join since
  order by days.d;
$$;

