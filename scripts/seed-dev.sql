-- Local demo data for the users created by scripts/seed-dev.mjs. Run by `pnpm seed:dev` (local database only).
-- Idempotent per user: a user who already has accounts is skipped, so it never doubles up on a re-run.
-- Amounts of accounts, transactions, transfers and recurring rules are written as 'plain:<paisa>' markers (Postgres has
-- no encryption key); seed-dev.mjs then runs the backfill, which turns every marker into real ciphertext. Goal and debt
-- totals are kept right by the same triggers the app relies on.

create or replace function pg_temp.m(rupees numeric) returns text language sql immutable as $$ select 'plain:' || round(rupees * 100)::bigint $$;

create or replace function pg_temp.seed_user(p_email text, p_scale numeric)
returns void
language plpgsql
as $$
declare
  u uuid := (select id from auth.users where email = p_email);
  a_cash uuid; a_bank uuid; a_bkash uuid; a_save uuid;
  c record;
  m int;
  d date;
  g_laptop uuid; g_trip uuid; g_emergency uuid;
  r_rent uuid; r_net uuid; r_salary uuid;
  t uuid;
  debt uuid;
begin
  if u is null then raise notice 'skip %: no such user', p_email; return; end if;
  if exists (select 1 from public.accounts where user_id = u) then raise notice 'skip %: already has data', p_email; return; end if;

  insert into public.accounts (user_id, name, type, provider, opening_balance_enc, color, icon) values
    (u, 'Cash wallet', 'cash', null, pg_temp.m(110000 * p_scale), '#f59e0b', 'wallet') returning id into a_cash;
  insert into public.accounts (user_id, name, type, provider, opening_balance_enc, account_last4, color, icon) values
    (u, 'BRAC Bank', 'bank', null, pg_temp.m(85000 * p_scale), '4821', '#0ea5e9', 'landmark') returning id into a_bank;
  insert into public.accounts (user_id, name, type, provider, opening_balance_enc, color, icon) values
    (u, 'bKash', 'mobile_wallet', 'bkash', pg_temp.m(110000 * p_scale), '#ec4899', 'smartphone') returning id into a_bkash;
  insert into public.accounts (user_id, name, type, provider, opening_balance_enc, color, icon) values
    (u, 'DPS savings', 'savings', null, pg_temp.m(120000 * p_scale), '#10b981', 'piggy-bank') returning id into a_save;

  -- Recurring items (the app turns these into real transactions on their dates).
  insert into public.recurring_transactions (user_id, account_id, category_id, type, amount_enc, description, frequency, start_date, next_run_date)
    values (u, a_bank, (select id from public.categories where user_id = u and slug = 'rent'), 'expense', pg_temp.m(18000 * p_scale), 'House rent', 'monthly',
            date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month')::date) returning id into r_rent;
  insert into public.recurring_transactions (user_id, account_id, category_id, type, amount_enc, description, frequency, start_date, next_run_date)
    values (u, a_bkash, (select id from public.categories where user_id = u and slug = 'internet'), 'expense', pg_temp.m(1200 * p_scale), 'Home internet', 'monthly',
            (date_trunc('month', current_date) + interval '9 days')::date, (date_trunc('month', current_date) + interval '1 month 9 days')::date) returning id into r_net;
  insert into public.recurring_transactions (user_id, account_id, category_id, type, amount_enc, description, frequency, start_date, next_run_date)
    values (u, a_bank, (select id from public.categories where user_id = u and slug = 'salary'), 'income', pg_temp.m(75000 * p_scale), 'Monthly salary', 'monthly',
            date_trunc('month', current_date)::date, (date_trunc('month', current_date) + interval '1 month')::date) returning id into r_salary;

  -- Four months of history: salary, rent and bills each month, plus everyday spending spread over the days.
  for m in 0..3 loop
    d := (date_trunc('month', current_date) - make_interval(months => m))::date;

    insert into public.transactions (user_id, account_id, type, amount_enc, category_id, description, transaction_date, recurring_id) values
      (u, a_bank, 'income', pg_temp.m(75000 * p_scale), (select id from public.categories where user_id = u and slug = 'salary'), 'Monthly salary', d + 1, r_salary),
      (u, a_bank, 'expense', pg_temp.m(18000 * p_scale), (select id from public.categories where user_id = u and slug = 'rent'), 'House rent', d + 2, r_rent),
      (u, a_bkash, 'expense', pg_temp.m(1200 * p_scale), (select id from public.categories where user_id = u and slug = 'internet'), 'Home internet', d + 9, r_net),
      (u, a_bkash, 'expense', pg_temp.m((1400 + 300 * m) * p_scale), (select id from public.categories where user_id = u and slug = 'electricity'), 'DESCO prepaid', d + 11, null);
    if m % 2 = 0 then
      insert into public.transactions (user_id, account_id, type, amount_enc, category_id, description, transaction_date)
        values (u, a_bkash, 'income', pg_temp.m((12000 + 2500 * m) * p_scale), (select id from public.categories where user_id = u and slug = 'freelancing'), 'Upwork payout', d + 15);
    end if;

    for c in
      select * from (values
        ('groceries', a_cash,  'Bazar from Karwan Bazar', 1850, 3),
        ('groceries', a_bkash, 'Shwapno', 2400, 7),
        ('food',      a_bkash, 'Foodpanda', 650, 5),
        ('food',      a_cash,  'Tea and snacks', 180, 2),
        ('transport', a_bkash, 'Pathao ride', 240, 2),
        ('transport', a_cash,  'CNG', 300, 6),
        ('shopping',  a_bank,  'Aarong', 3200, 18),
        ('healthcare', a_cash, 'Pharmacy', 760, 21),
        ('family',    a_bkash, 'Sent to parents', 5000, 25),
        ('entertainment', a_bkash, 'Movie tickets', 900, 27),
        ('education', a_bank, 'Online course', 2500, 13)
      ) as v(slug, acct, descr, amt, every)
    loop
      -- "every" N days within the month, never in the future.
      for i in 0..(28 / c.every) loop
        exit when d + c.every * i + 1 > current_date or c.every * i > 27;
        insert into public.transactions (user_id, account_id, type, amount_enc, category_id, description, transaction_date)
          values (u, c.acct, 'expense', pg_temp.m(round((c.amt * p_scale * (0.75 + ((i * 37 + m * 11) % 50) / 100.0))::numeric, 0)),
                  (select id from public.categories where user_id = u and slug = c.slug), c.descr, d + c.every * i + 1);
      end loop;
    end loop;
  end loop;

  -- A transfer between own accounts (bank to bKash, with a fee).
  insert into public.transfers (user_id, from_account_id, to_account_id, amount_enc, fee_enc, transfer_date, description)
    values (u, a_bank, a_bkash, pg_temp.m(5000 * p_scale), pg_temp.m(18.5), current_date - 6, 'Top up bKash') returning id into t;
  insert into public.transactions (user_id, account_id, type, amount_enc, is_outflow, description, transaction_date, transfer_id) values
    (u, a_bank, 'transfer', pg_temp.m(5000 * p_scale), true, 'Top up bKash', current_date - 6, t),
    (u, a_bkash, 'transfer', pg_temp.m(5000 * p_scale), false, 'Top up bKash', current_date - 6, t);
  insert into public.transactions (user_id, account_id, type, amount_enc, category_id, description, transaction_date, transfer_id)
    values (u, a_bank, 'expense', pg_temp.m(18.5), (select id from public.categories where user_id = u and slug = 'transfer-fees'), 'Transfer fee', current_date - 6, t);

  -- Budgets for this month (some over, some under) and last month.
  for c in select * from (values ('groceries', 12000), ('food', 4000), ('transport', 3000), ('shopping', 2500), ('entertainment', 1500)) as v(slug, amt) loop
    insert into public.budgets (user_id, category_id, month, amount) values
      (u, (select id from public.categories where user_id = u and slug = c.slug), date_trunc('month', current_date)::date, c.amt * p_scale),
      (u, (select id from public.categories where user_id = u and slug = c.slug), (date_trunc('month', current_date) - interval '1 month')::date, c.amt * p_scale);
  end loop;

  -- Savings goals with contributions (one finished).
  insert into public.savings_goals (user_id, name, target_amount, target_date, color, icon)
    values (u, 'New laptop', 150000 * p_scale, current_date + 120, '#6366f1', 'laptop') returning id into g_laptop;
  insert into public.savings_goals (user_id, name, target_amount, target_date, color, icon)
    values (u, 'Cox''s Bazar trip', 40000 * p_scale, current_date + 45, '#0ea5e9', 'plane') returning id into g_trip;
  insert into public.savings_goals (user_id, name, target_amount, color, icon)
    values (u, 'Emergency fund', 50000 * p_scale, '#10b981', 'shield') returning id into g_emergency;
  insert into public.goal_contributions (user_id, goal_id, amount, kind, contribution_date, note) values
    (u, g_laptop, 30000 * p_scale, 'deposit', current_date - 80, 'Bonus'),
    (u, g_laptop, 25000 * p_scale, 'deposit', current_date - 40, null),
    (u, g_laptop, 5000 * p_scale, 'withdraw', current_date - 20, 'Needed for bills'),
    (u, g_trip, 18000 * p_scale, 'deposit', current_date - 30, null),
    (u, g_emergency, 50000 * p_scale, 'deposit', current_date - 90, 'Done');

  -- Debts both ways, one partly paid, one settled.
  insert into public.debts (user_id, person_name, direction, principal, due_date, notes)
    values (u, 'Rahim', 'lent', 15000 * p_scale, current_date + 20, 'For his bike repair') returning id into debt;
  insert into public.debt_payments (user_id, debt_id, amount, payment_date) values (u, debt, 6000 * p_scale, current_date - 10);
  update public.debts set paid_amount = 6000 * p_scale where id = debt;
  insert into public.debts (user_id, person_name, direction, principal, due_date)
    values (u, 'Karim bhai', 'borrowed', 8000 * p_scale, current_date - 3);
  insert into public.debts (user_id, person_name, direction, principal, paid_amount)
    values (u, 'Nusrat', 'lent', 2000 * p_scale, 2000 * p_scale);


  raise notice 'seeded %', p_email;
end;
$$;

select pg_temp.seed_user('iqbal@test.com', 1);
select pg_temp.seed_user('other@test.com', 0.6);
