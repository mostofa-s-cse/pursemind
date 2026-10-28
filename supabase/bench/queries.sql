-- Runs the app's real read queries N times as one bench user (RLS active) and prints avg/max ms.
-- Usage: docker exec -i supabase_db_hisabai psql -U postgres -P pager=off < supabase/bench/queries.sql
\set ON_ERROR_STOP on
select id as uid from auth.users where email = 'bench1@bench.test' \gset

create or replace function pg_temp.bench(label text, q text, n int default 20)
returns table (query text, avg_ms numeric, max_ms numeric, rows_returned bigint)
language plpgsql as $$
declare t0 timestamptz; i int; d numeric; tot numeric := 0; mx numeric := 0; c bigint;
begin
  execute q;  -- warm up caches
  for i in 1..n loop
    t0 := clock_timestamp();
    execute 'select count(*) from (' || q || ') s' into c;
    d := extract(epoch from clock_timestamp() - t0) * 1000;
    tot := tot + d; mx := greatest(mx, d);
  end loop;
  return query select label, round(tot / n, 2), round(mx, 2), c;
end $$;

grant all on function pg_temp.bench(text, text, int) to public;
set role authenticated;
select set_config('request.jwt.claim.sub', :'uid', false);

select * from pg_temp.bench('user rows (context)', 'select 1 from public.transactions');
select * from pg_temp.bench('cashflow month by day', $q$select * from public.cashflow(date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month - 1 day')::date, 'day')$q$);
select * from pg_temp.bench('category_totals month', $q$select * from public.category_totals(date_trunc('month', current_date)::date, current_date, 'expense')$q$);
select * from pg_temp.bench('account_totals month', $q$select * from public.account_totals(date_trunc('month', current_date)::date, current_date)$q$);
select * from pg_temp.bench('trend 6 months', $q$select * from public.cashflow((current_date - interval '6 months')::date, current_date, 'month')$q$);
select * from pg_temp.bench('year by month', $q$select * from public.cashflow(date_trunc('year', current_date)::date, current_date, 'month')$q$);
select * from pg_temp.bench('5 years by month', $q$select * from public.cashflow((current_date - interval '5 years')::date, current_date, 'month')$q$);
select * from pg_temp.bench('category_totals 1 year', $q$select * from public.category_totals((current_date - interval '1 year')::date, current_date, 'expense')$q$);
select * from pg_temp.bench('net_worth_by_month(12)', $q$select * from public.net_worth_by_month(12)$q$);
select * from pg_temp.bench('balance_history 60d', $q$select * from public.account_balance_history((select id from public.accounts order by created_at limit 1), (current_date - 59), current_date)$q$);
select * from pg_temp.bench('recent 8 with joins', $q$select t.*, a.name, c.name from public.transactions t left join public.accounts a on a.id = t.account_id left join public.categories c on c.id = t.category_id order by t.transaction_date desc, t.created_at desc limit 8$q$);
select * from pg_temp.bench('list page1 (25) + exact count', $q$(select null::bigint, null::text union all select count(*), null from public.transactions) union all (select 1, description from public.transactions order by transaction_date desc, created_at desc limit 25)$q$);
select * from pg_temp.bench('list offset 3000 (25)', $q$select * from public.transactions order by transaction_date desc, created_at desc offset 3000 limit 25$q$);
select * from pg_temp.bench('list filter account+category', $q$select * from public.transactions where account_id = (select id from public.accounts order by created_at limit 1) and category_id = (select id from public.categories where slug = 'groceries' limit 1) order by transaction_date desc, created_at desc limit 25$q$);
select * from pg_temp.bench('search ilike (selective term)', $q$select * from public.transactions where description ilike '%heavy 99871%' or notes ilike '%heavy 99871%' order by transaction_date desc limit 25$q$);
select * from pg_temp.bench('export all rows (3 years)', $q$select * from public.transactions where transaction_date >= current_date - 1095 order by transaction_date$q$, 3);
