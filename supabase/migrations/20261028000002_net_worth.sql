-- Month-end balance across active accounts for the last N months (net worth trend).
create or replace function public.net_worth_by_month(p_months integer default 12)
returns table (month_end date, balance numeric)
language sql
stable
set search_path = ''
as $$
  with months as (
    select (date_trunc('month', (now() at time zone 'Asia/Dhaka')::date) - make_interval(months => g))::date as month_start
    from generate_series(greatest(p_months, 1) - 1, 0, -1) g
  )
  select
    (m.month_start + interval '1 month' - interval '1 day')::date,
    (select coalesce(sum(a.opening_balance), 0)
       from public.accounts a
       where a.user_id = (select auth.uid()) and a.is_active)
    + (select coalesce(sum(t.signed_amount), 0)
         from public.transactions t
         join public.accounts a on a.id = t.account_id
         where t.user_id = (select auth.uid()) and a.is_active
           and t.transaction_date <= (m.month_start + interval '1 month' - interval '1 day')::date)
  from months m
  order by 1;
$$;

grant execute on function public.net_worth_by_month(integer) to authenticated;
revoke execute on function public.net_worth_by_month(integer) from public, anon;
