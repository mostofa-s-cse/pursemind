-- Synthetic load for query benchmarking. LOCAL DATABASES ONLY.
-- Usage: docker exec -i supabase_db_hisabai psql -U postgres -v users=300 -v per_user=3300 < supabase/bench/seed.sql
-- Bench users are identified by the @bench.test email domain; remove with supabase/bench/clean.sql.
\set ON_ERROR_STOP on
\timing on

insert into auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
       'bench' || g || '@bench.test', 'x', now(), now(), now(), '{}', '{}'
from generate_series(1, :users) g;

insert into public.accounts (user_id, name, type, opening_balance, color, icon)
select p.id, 'Account ' || n, (array['cash','bank','mobile_wallet','savings','bank'])[n], 10000, '#10b981', 'wallet'
from public.profiles p
join auth.users u on u.id = p.id and u.email like '%@bench.test'
cross join generate_series(1, 5) n;

alter table public.transactions disable trigger transactions_balance;

with u as (
  select p.id,
         (select array_agg(a.id) from public.accounts a where a.user_id = p.id) as accs,
         (select array_agg(c.id) from public.categories c where c.user_id = p.id and c.kind = 'expense') as exp_cats,
         (select array_agg(c.id) from public.categories c where c.user_id = p.id and c.kind = 'income') as inc_cats
  from public.profiles p join auth.users au on au.id = p.id and au.email like '%@bench.test'
), r as materialized (
  select u.*, g, random() as r_type, random() as r_acc, random() as r_cat, random() as r_amt, random() as r_day
  from u cross join generate_series(1, :per_user) g
)
insert into public.transactions (user_id, account_id, type, amount, category_id, description, transaction_date)
select id,
       accs[1 + floor(r_acc * 5)::int],
       case when r_type < 0.88 then 'expense' else 'income' end,
       round((50 + r_amt * 4950)::numeric, 2),
       case when r_type < 0.88 then exp_cats[1 + floor(r_cat * array_length(exp_cats, 1))::int]
            else inc_cats[1 + floor(r_cat * array_length(inc_cats, 1))::int] end,
       'bench ' || g,
       current_date - floor(r_day * 1095)::int
from r;

alter table public.transactions enable trigger transactions_balance;

-- rebuild balances in one pass (the per-row trigger was skipped for speed)
alter table public.accounts disable trigger accounts_sync_opening;
update public.accounts a
   set current_balance = a.opening_balance + coalesce((select sum(t.signed_amount) from public.transactions t where t.account_id = a.id), 0)
 where a.user_id in (select id from auth.users where email like '%@bench.test');
alter table public.accounts enable trigger accounts_sync_opening;

analyze public.transactions;
analyze public.accounts;
select count(*) as total_transactions from public.transactions;
