-- Hisabai: personal finance schema
-- Rules: money is numeric(18,2); every row is owned by a user; RLS isolates users;
-- account balances are maintained by triggers so every write path stays consistent.

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  currency text not null default 'BDT',
  locale text not null default 'en' check (locale in ('en', 'bn')),
  month_start_day smallint not null default 1 check (month_start_day between 1 and 28),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- accounts
-- ---------------------------------------------------------------------------
create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  type text not null check (type in ('cash', 'bank', 'mobile_wallet', 'savings', 'other')),
  provider text check (provider in ('bkash', 'nagad', 'rocket', 'upay', 'other')),
  opening_balance numeric(18, 2) not null default 0,
  current_balance numeric(18, 2) not null default 0,
  currency text not null default 'BDT',
  account_last4 text check (account_last4 ~ '^[0-9]{0,4}$'), -- never store full numbers
  color text not null default '#10b981',
  icon text not null default 'wallet',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create index accounts_user_idx on public.accounts (user_id, is_active);
create trigger accounts_updated_at before update on public.accounts
  for each row execute function public.set_updated_at();

-- keep current_balance in step when opening balance is edited
create or replace function public.accounts_sync_opening()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.current_balance = new.opening_balance;
  elsif pg_trigger_depth() = 1 then
    -- direct client update: balance only moves via the opening balance or transactions
    new.current_balance = old.current_balance + (new.opening_balance - old.opening_balance);
  end if;
  return new;
end;
$$;
create trigger accounts_sync_opening before insert or update on public.accounts
  for each row execute function public.accounts_sync_opening();

-- ---------------------------------------------------------------------------
-- categories
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  slug text, -- set for built-in categories, null for custom
  name text not null check (char_length(name) between 1 and 60),
  name_bn text,
  kind text not null check (kind in ('income', 'expense')),
  color text not null default '#64748b',
  icon text not null default 'tag',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index categories_user_slug_idx on public.categories (user_id, slug) where slug is not null;
create index categories_user_kind_idx on public.categories (user_id, kind);

-- ---------------------------------------------------------------------------
-- transfers (header row; legs live in transactions)
-- ---------------------------------------------------------------------------
create table public.transfers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  from_account_id uuid not null,
  to_account_id uuid not null,
  amount numeric(18, 2) not null check (amount > 0),
  fee numeric(18, 2) not null default 0 check (fee >= 0),
  transfer_date date not null default current_date,
  description text,
  created_at timestamptz not null default now(),
  check (from_account_id <> to_account_id),
  foreign key (from_account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  foreign key (to_account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  unique (id, user_id)
);
create index transfers_user_date_idx on public.transfers (user_id, transfer_date desc);

-- ---------------------------------------------------------------------------
-- recurring transactions
-- ---------------------------------------------------------------------------
create table public.recurring_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid not null,
  category_id uuid,
  type text not null check (type in ('income', 'expense')),
  amount numeric(18, 2) not null check (amount > 0),
  description text not null,
  frequency text not null check (frequency in ('daily', 'weekly', 'monthly', 'yearly')),
  interval_count smallint not null default 1 check (interval_count between 1 and 52),
  start_date date not null default current_date,
  next_run_date date not null default current_date,
  end_date date,
  remind_days_before smallint not null default 2 check (remind_days_before between 0 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id)
);
create index recurring_user_next_idx on public.recurring_transactions (user_id, is_active, next_run_date);
create trigger recurring_updated_at before update on public.recurring_transactions
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- transactions
-- ---------------------------------------------------------------------------
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  account_id uuid not null,
  type text not null check (type in ('income', 'expense', 'transfer', 'adjustment')),
  amount numeric(18, 2) not null check (amount > 0),
  -- direction only matters for transfer/adjustment legs
  is_outflow boolean not null default false,
  category_id uuid,
  description text,
  transaction_date date not null default current_date,
  notes text,
  receipt_url text, -- storage object path inside the receipts bucket
  transfer_id uuid,
  recurring_id uuid references public.recurring_transactions (id) on delete set null,
  signed_amount numeric(18, 2) generated always as (
    case
      when type = 'income' then amount
      when type = 'expense' then -amount
      when is_outflow then -amount
      else amount
    end
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete cascade,
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete set null (category_id),
  foreign key (transfer_id, user_id) references public.transfers (id, user_id) on delete cascade
);
create index transactions_user_date_idx on public.transactions (user_id, transaction_date desc, created_at desc);
create index transactions_account_date_idx on public.transactions (account_id, transaction_date desc);
create index transactions_category_idx on public.transactions (category_id);
create index transactions_transfer_idx on public.transactions (transfer_id) where transfer_id is not null;
create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

create or replace function public.apply_transaction_balance()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    update public.accounts
      set current_balance = current_balance - old.signed_amount
      where id = old.account_id;
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    update public.accounts
      set current_balance = current_balance + new.signed_amount
      where id = new.account_id;
  end if;
  return null;
end;
$$;
create trigger transactions_balance
  after insert or update or delete on public.transactions
  for each row execute function public.apply_transaction_balance();

-- ---------------------------------------------------------------------------
-- budgets (one per category per month; month = first day of month)
-- ---------------------------------------------------------------------------
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  category_id uuid not null,
  month date not null check (extract(day from month) = 1),
  amount numeric(18, 2) not null check (amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (category_id, user_id) references public.categories (id, user_id) on delete cascade,
  unique (user_id, category_id, month)
);
create trigger budgets_updated_at before update on public.budgets
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- savings goals (earmarks: contributions do not move money or count as expense)
-- ---------------------------------------------------------------------------
create table public.savings_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  target_amount numeric(18, 2) not null check (target_amount > 0),
  current_amount numeric(18, 2) not null default 0 check (current_amount >= 0),
  target_date date,
  color text not null default '#f59e0b',
  icon text not null default 'target',
  is_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index savings_goals_user_idx on public.savings_goals (user_id);
create trigger savings_goals_updated_at before update on public.savings_goals
  for each row execute function public.set_updated_at();

create table public.goal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal_id uuid not null references public.savings_goals (id) on delete cascade,
  amount numeric(18, 2) not null check (amount > 0),
  kind text not null check (kind in ('deposit', 'withdraw')),
  contribution_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index goal_contributions_goal_idx on public.goal_contributions (goal_id, contribution_date desc);

create or replace function public.apply_goal_contribution()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_delta numeric(18, 2);
  v_goal uuid;
begin
  if tg_op = 'DELETE' then
    v_goal := old.goal_id;
    v_delta := case old.kind when 'deposit' then -old.amount else old.amount end;
  else
    v_goal := new.goal_id;
    v_delta := case new.kind when 'deposit' then new.amount else -new.amount end;
  end if;

  update public.savings_goals
    set current_amount = current_amount + v_delta,
        is_completed = (current_amount + v_delta) >= target_amount
    where id = v_goal;
  return null;
end;
$$;
create trigger goal_contributions_apply
  after insert or delete on public.goal_contributions
  for each row execute function public.apply_goal_contribution();

-- ---------------------------------------------------------------------------
-- debts (money lent to / borrowed from people)
-- ---------------------------------------------------------------------------
create table public.debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  person_name text not null check (char_length(person_name) between 1 and 80),
  direction text not null check (direction in ('lent', 'borrowed')),
  principal numeric(18, 2) not null check (principal > 0),
  paid_amount numeric(18, 2) not null default 0 check (paid_amount >= 0),
  due_date date,
  notes text,
  is_settled boolean generated always as (paid_amount >= principal) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index debts_user_idx on public.debts (user_id, is_settled);
create trigger debts_updated_at before update on public.debts
  for each row execute function public.set_updated_at();

create table public.debt_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  debt_id uuid not null references public.debts (id) on delete cascade,
  amount numeric(18, 2) not null check (amount > 0),
  payment_date date not null default current_date,
  account_id uuid,
  transaction_id uuid references public.transactions (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (account_id, user_id) references public.accounts (id, user_id) on delete set null (account_id)
);
create index debt_payments_debt_idx on public.debt_payments (debt_id);

-- ---------------------------------------------------------------------------
-- AI insights, notifications, rate limiting
-- ---------------------------------------------------------------------------
create table public.financial_insights (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('monthly_analysis', 'savings_tips', 'forecast', 'chat')),
  period_start date,
  period_end date,
  locale text not null default 'en',
  content text not null,
  model text,
  created_at timestamptz not null default now()
);
create index financial_insights_user_idx on public.financial_insights (user_id, created_at desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null check (type in ('budget_warning', 'budget_exceeded', 'bill_due', 'goal_reached', 'debt_due', 'system')),
  title text not null,
  body text,
  link text,
  dedupe_key text,
  is_read boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index notifications_user_idx on public.notifications (user_id, is_read, created_at desc);

create table public.rate_limits (
  user_id uuid not null references public.profiles (id) on delete cascade,
  key text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (user_id, key, window_start)
);

-- ---------------------------------------------------------------------------
-- row level security: a user only ever sees their own rows
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'accounts', 'categories', 'transfers', 'recurring_transactions', 'transactions',
    'budgets', 'savings_goals', 'goal_contributions', 'debts', 'debt_payments',
    'financial_insights', 'notifications', 'rate_limits'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for all to authenticated
         using (user_id = (select auth.uid()))
         with check (user_id = (select auth.uid()))',
      t || '_owner', t);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
create policy profiles_owner on public.profiles for all to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- new user bootstrap: profile + default categories
-- ---------------------------------------------------------------------------
create or replace function public.seed_default_categories(p_user uuid)
returns void
language sql
set search_path = ''
as $$
  insert into public.categories (user_id, slug, name, name_bn, kind, color, icon, is_default) values
    (p_user, 'groceries',     'Bazar / Groceries', 'বাজার',             'expense', '#16a34a', 'shopping-basket', true),
    (p_user, 'food',          'Food & Dining',     'খাবার ও রেস্তোরাঁ', 'expense', '#f97316', 'utensils',        true),
    (p_user, 'transport',     'Transportation',    'যাতায়াত',           'expense', '#0ea5e9', 'bus',             true),
    (p_user, 'rent',          'Rent',              'বাসা ভাড়া',         'expense', '#8b5cf6', 'home',            true),
    (p_user, 'electricity',   'Electricity',       'বিদ্যুৎ বিল',        'expense', '#eab308', 'zap',             true),
    (p_user, 'internet',      'Internet',          'ইন্টারনেট',          'expense', '#06b6d4', 'wifi',            true),
    (p_user, 'shopping',      'Shopping',          'কেনাকাটা',           'expense', '#ec4899', 'shopping-bag',    true),
    (p_user, 'healthcare',    'Healthcare',        'স্বাস্থ্যসেবা',       'expense', '#ef4444', 'heart-pulse',     true),
    (p_user, 'education',     'Education',         'শিক্ষা',             'expense', '#6366f1', 'graduation-cap',  true),
    (p_user, 'entertainment', 'Entertainment',     'বিনোদন',             'expense', '#d946ef', 'clapperboard',    true),
    (p_user, 'family',        'Family Expenses',   'পারিবারিক খরচ',      'expense', '#14b8a6', 'users',           true),
    (p_user, 'personal',      'Personal Expenses', 'ব্যক্তিগত খরচ',      'expense', '#a855f7', 'user',            true),
    (p_user, 'travel',        'Travel',            'ভ্রমণ',              'expense', '#3b82f6', 'plane',           true),
    (p_user, 'transfer-fees', 'Transfer Fees',     'ট্রান্সফার ফি',      'expense', '#94a3b8', 'receipt',         true),
    (p_user, 'others',        'Others',            'অন্যান্য',           'expense', '#64748b', 'ellipsis',        true),
    (p_user, 'salary',        'Salary',            'বেতন',               'income',  '#10b981', 'banknote',        true),
    (p_user, 'business',      'Business',          'ব্যবসা',             'income',  '#059669', 'briefcase',       true),
    (p_user, 'freelancing',   'Freelancing',       'ফ্রিল্যান্সিং',       'income',  '#0d9488', 'laptop',          true),
    (p_user, 'investment',    'Investment',        'বিনিয়োগ',           'income',  '#65a30d', 'trending-up',     true),
    (p_user, 'rental-income', 'Rental Income',     'ভাড়া আয়',           'income',  '#84cc16', 'building',        true),
    (p_user, 'gifts',         'Gifts',             'উপহার',              'income',  '#f43f5e', 'gift',            true),
    (p_user, 'other-income',  'Other Income',      'অন্যান্য আয়',       'income',  '#22c55e', 'plus-circle',     true)
  on conflict do nothing;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1)));
  perform public.seed_default_categories(new.id);
  return new;
end;
$$;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- atomic operations (single DB transaction each)
-- ---------------------------------------------------------------------------
create or replace function public.create_transfer(
  p_from uuid,
  p_to uuid,
  p_amount numeric,
  p_fee numeric default 0,
  p_date date default current_date,
  p_description text default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_fee_cat uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_from = p_to then raise exception 'source and destination must differ'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'amount must be positive'; end if;
  if coalesce(p_fee, 0) < 0 then raise exception 'fee cannot be negative'; end if;

  insert into public.transfers (user_id, from_account_id, to_account_id, amount, fee, transfer_date, description)
  values (v_uid, p_from, p_to, p_amount, coalesce(p_fee, 0), p_date, p_description)
  returning id into v_id; -- composite FKs reject accounts owned by someone else

  insert into public.transactions (user_id, account_id, type, amount, is_outflow, description, transaction_date, transfer_id)
  values
    (v_uid, p_from, 'transfer', p_amount, true,  p_description, p_date, v_id),
    (v_uid, p_to,   'transfer', p_amount, false, p_description, p_date, v_id);

  -- only the fee is a real expense
  if coalesce(p_fee, 0) > 0 then
    select id into v_fee_cat from public.categories where user_id = v_uid and slug = 'transfer-fees';
    insert into public.transactions (user_id, account_id, type, amount, category_id, description, transaction_date, transfer_id)
    values (v_uid, p_from, 'expense', p_fee, v_fee_cat, 'Transfer fee', p_date, v_id);
  end if;

  return v_id;
end;
$$;

create or replace function public.record_debt_payment(
  p_debt uuid,
  p_amount numeric,
  p_account uuid default null,
  p_date date default current_date
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_debt public.debts;
  v_tx uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  select * into v_debt from public.debts where id = p_debt and user_id = v_uid for update;
  if not found then raise exception 'debt not found'; end if;
  if p_amount <= 0 or p_amount > (v_debt.principal - v_debt.paid_amount) then
    raise exception 'amount exceeds remaining balance';
  end if;

  -- repayments move cash but are not income/expense, so they are adjustments
  if p_account is not null then
    insert into public.transactions (user_id, account_id, type, amount, is_outflow, description, transaction_date)
    values (
      v_uid, p_account, 'adjustment', p_amount,
      v_debt.direction = 'borrowed',
      case v_debt.direction when 'lent' then 'Repayment from ' else 'Repayment to ' end || v_debt.person_name,
      p_date
    )
    returning id into v_tx;
  end if;

  insert into public.debt_payments (user_id, debt_id, amount, payment_date, account_id, transaction_id)
  values (v_uid, p_debt, p_amount, p_date, p_account, v_tx);

  update public.debts set paid_amount = paid_amount + p_amount where id = p_debt;
end;
$$;

create or replace function public.process_recurring(p_today date default (now() at time zone 'Asia/Dhaka')::date)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  r public.recurring_transactions;
  v_count integer := 0;
begin
  if v_uid is null then return 0; end if;

  for r in
    select * from public.recurring_transactions
    where user_id = v_uid and is_active and next_run_date <= p_today
    for update
  loop
    while r.next_run_date <= p_today and (r.end_date is null or r.next_run_date <= r.end_date) loop
      insert into public.transactions
        (user_id, account_id, type, amount, category_id, description, transaction_date, recurring_id)
      values
        (v_uid, r.account_id, r.type, r.amount, r.category_id, r.description, r.next_run_date, r.id);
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

create or replace function public.check_rate_limit(p_key text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits integer;
begin
  if v_uid is null then return false; end if;
  insert into public.rate_limits (user_id, key, window_start, hits)
  values (v_uid, p_key, v_window, 1)
  on conflict (user_id, key, window_start) do update set hits = public.rate_limits.hits + 1
  returning hits into v_hits;

  delete from public.rate_limits where user_id = v_uid and window_start < now() - interval '1 day';
  return v_hits <= p_limit;
end;
$$;

-- ---------------------------------------------------------------------------
-- reporting functions (income/expense exclude transfers and adjustments)
-- ---------------------------------------------------------------------------
create or replace function public.category_totals(
  p_from date,
  p_to date,
  p_kind text default 'expense',
  p_account uuid default null
)
returns table (category_id uuid, total numeric, tx_count bigint)
language sql
stable
set search_path = ''
as $$
  select t.category_id, sum(t.amount), count(*)
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.type = p_kind
    and t.transaction_date between p_from and p_to
    and (p_account is null or t.account_id = p_account)
  group by t.category_id
  order by 2 desc;
$$;

create or replace function public.cashflow(
  p_from date,
  p_to date,
  p_bucket text default 'day',
  p_account uuid default null
)
returns table (bucket date, income numeric, expense numeric)
language sql
stable
set search_path = ''
as $$
  select
    date_trunc(case when p_bucket in ('day', 'week', 'month') then p_bucket else 'day' end, t.transaction_date)::date,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0),
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.type in ('income', 'expense')
    and t.transaction_date between p_from and p_to
    and (p_account is null or t.account_id = p_account)
  group by 1
  order by 1;
$$;

create or replace function public.account_balance_history(p_account uuid, p_from date, p_to date)
returns table (day date, balance numeric)
language sql
stable
set search_path = ''
as $$
  with opening as (
    select a.opening_balance
           + coalesce(sum(t.signed_amount) filter (where t.transaction_date < p_from), 0) as bal
    from public.accounts a
    left join public.transactions t on t.account_id = a.id
    where a.id = p_account and a.user_id = (select auth.uid())
    group by a.id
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
  select days.d, o.bal + sum(coalesce(daily.s, 0)) over (order by days.d)
  from days
  left join daily on daily.d = days.d
  cross join opening o
  order by days.d;
$$;

create or replace function public.account_totals(p_from date, p_to date)
returns table (account_id uuid, income numeric, expense numeric)
language sql
stable
set search_path = ''
as $$
  select
    t.account_id,
    coalesce(sum(t.amount) filter (where t.type = 'income'), 0),
    coalesce(sum(t.amount) filter (where t.type = 'expense'), 0)
  from public.transactions t
  where t.user_id = (select auth.uid())
    and t.type in ('income', 'expense')
    and t.transaction_date between p_from and p_to
  group by t.account_id;
$$;

-- ---------------------------------------------------------------------------
-- receipts storage (private bucket, files live under <user_id>/...)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('receipts', 'receipts', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create policy receipts_owner_select on storage.objects for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy receipts_owner_delete on storage.objects for delete to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- privileges: signed-in users only; row level security does the per-user filtering
-- ---------------------------------------------------------------------------
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
-- trigger-only functions need no direct callers
revoke execute on function public.handle_new_user() from authenticated;
