-- Optional bank and card details on an account. All columns are optional.
-- The full card number is deliberately NOT stored, only its last 4 digits (and the expiry month/year and card type):
-- a full number plus expiry is what card fraud needs, and keeping it would make this app a card-data store.
-- Never store the CVV/CVC, a PIN, an OTP or a password.

alter table public.accounts
  add column bank_name text check (char_length(bank_name) <= 80),
  add column account_number text check (account_number ~ '^[0-9A-Za-z -]{4,34}$'),
  add column account_holder text check (char_length(account_holder) <= 80),
  add column branch_name text check (char_length(branch_name) <= 80),
  add column bank_address text check (char_length(bank_address) <= 200),
  add column card_last4 text check (card_last4 ~ '^[0-9]{4}$'),
  add column card_expiry text check (card_expiry ~ '^(0[1-9]|1[0-2])/[0-9]{2}$'),
  add column card_type text check (card_type in ('visa', 'mastercard', 'amex', 'unionpay', 'nexus', 'other'));

-- Backups carry the new fields, so a restore does not lose them.
create or replace function public.restore_backup(p jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  r record;
  v_new uuid;
  v_acc jsonb := '{}'; v_cat jsonb := '{}'; v_tr jsonb := '{}'; v_rc jsonb := '{}'; v_goal jsonb := '{}'; v_debt jsonb := '{}';
  v_counts jsonb;
  v_tbl text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p ->> 'app' is distinct from 'hisabai' or (p ->> 'version')::int <> 1 then raise exception 'unsupported backup file'; end if;

  foreach v_tbl in array array['accounts','categories','transfers','recurring_transactions','transactions','budgets','savings_goals','goal_contributions','debts','debt_payments'] loop
    if coalesce(jsonb_array_length(p -> v_tbl), 0) > 100000 then raise exception 'backup too large'; end if;
  end loop;

  delete from public.accounts where user_id = v_uid;          -- cascades transactions, transfers, recurring
  delete from public.budgets where user_id = v_uid;
  delete from public.savings_goals where user_id = v_uid;     -- cascades contributions
  delete from public.debts where user_id = v_uid;             -- cascades payments
  delete from public.notifications where user_id = v_uid;
  delete from public.categories where user_id = v_uid and not is_default;

  for r in select * from jsonb_to_recordset(p -> 'accounts') as x(id uuid, name text, type text, provider text, opening_balance numeric, currency text, account_last4 text, color text, icon text, is_active boolean, bank_name text, account_number text, account_holder text, branch_name text, bank_address text, card_last4 text, card_expiry text, card_type text) loop
    v_new := gen_random_uuid();
    insert into public.accounts (id, user_id, name, type, provider, opening_balance, currency, account_last4, color, icon, is_active, bank_name, account_number, account_holder, branch_name, bank_address, card_last4, card_expiry, card_type)
    values (v_new, v_uid, r.name, r.type, r.provider, coalesce(r.opening_balance, 0), coalesce(r.currency, 'BDT'), r.account_last4, coalesce(r.color, '#10b981'), coalesce(r.icon, 'wallet'), coalesce(r.is_active, true), r.bank_name, r.account_number, r.account_holder, r.branch_name, r.bank_address, r.card_last4, r.card_expiry, r.card_type);
    v_acc := v_acc || jsonb_build_object(r.id::text, v_new);
  end loop;

  for r in select * from jsonb_to_recordset(p -> 'categories') as x(id uuid, slug text, name text, name_bn text, kind text, color text, icon text, is_default boolean) loop
    select id into v_new from public.categories where user_id = v_uid and slug is not null and slug = r.slug;
    if v_new is null then
      v_new := gen_random_uuid();
      insert into public.categories (id, user_id, name, name_bn, kind, color, icon, is_default)
      values (v_new, v_uid, r.name, r.name_bn, r.kind, coalesce(r.color, '#64748b'), coalesce(r.icon, 'tag'), false);
    end if;
    v_cat := v_cat || jsonb_build_object(r.id::text, v_new);
    v_new := null;
  end loop;

  for r in select * from jsonb_to_recordset(p -> 'transfers') as x(id uuid, from_account_id uuid, to_account_id uuid, amount numeric, fee numeric, transfer_date date, description text) loop
    v_new := gen_random_uuid();
    insert into public.transfers (id, user_id, from_account_id, to_account_id, amount, fee, transfer_date, description)
    values (v_new, v_uid, (v_acc ->> r.from_account_id::text)::uuid, (v_acc ->> r.to_account_id::text)::uuid, r.amount, coalesce(r.fee, 0), r.transfer_date, r.description);
    v_tr := v_tr || jsonb_build_object(r.id::text, v_new);
  end loop;

  for r in select * from jsonb_to_recordset(p -> 'recurring_transactions') as x(id uuid, account_id uuid, category_id uuid, type text, amount numeric, description text, frequency text, interval_count smallint, start_date date, next_run_date date, end_date date, remind_days_before smallint, is_active boolean) loop
    v_new := gen_random_uuid();
    insert into public.recurring_transactions (id, user_id, account_id, category_id, type, amount, description, frequency, interval_count, start_date, next_run_date, end_date, remind_days_before, is_active)
    values (v_new, v_uid, (v_acc ->> r.account_id::text)::uuid, (v_cat ->> r.category_id::text)::uuid, r.type, r.amount, r.description, r.frequency, coalesce(r.interval_count, 1), r.start_date, r.next_run_date, r.end_date, coalesce(r.remind_days_before, 2), coalesce(r.is_active, true));
    v_rc := v_rc || jsonb_build_object(r.id::text, v_new);
  end loop;

  -- balances are rebuilt by the transaction trigger from each account's restored opening balance
  insert into public.transactions (user_id, account_id, type, amount, is_outflow, category_id, description, transaction_date, notes, receipt_url, transfer_id, recurring_id)
  select v_uid, (v_acc ->> x.account_id::text)::uuid, x.type, x.amount, coalesce(x.is_outflow, false),
         (v_cat ->> x.category_id::text)::uuid, x.description, x.transaction_date, x.notes,
         case when x.receipt_url like v_uid::text || '/%' then x.receipt_url end,
         (v_tr ->> x.transfer_id::text)::uuid, (v_rc ->> x.recurring_id::text)::uuid
  from jsonb_to_recordset(p -> 'transactions') as x(account_id uuid, type text, amount numeric, is_outflow boolean, category_id uuid, description text, transaction_date date, notes text, receipt_url text, transfer_id uuid, recurring_id uuid);

  insert into public.budgets (user_id, category_id, month, amount)
  select v_uid, (v_cat ->> x.category_id::text)::uuid, x.month, x.amount
  from jsonb_to_recordset(p -> 'budgets') as x(category_id uuid, month date, amount numeric)
  where v_cat ? x.category_id::text
  on conflict do nothing;

  for r in select * from jsonb_to_recordset(p -> 'savings_goals') as x(id uuid, name text, target_amount numeric, target_date date, color text, icon text) loop
    v_new := gen_random_uuid();
    insert into public.savings_goals (id, user_id, name, target_amount, target_date, color, icon)
    values (v_new, v_uid, r.name, r.target_amount, r.target_date, coalesce(r.color, '#f59e0b'), coalesce(r.icon, 'target'));
    v_goal := v_goal || jsonb_build_object(r.id::text, v_new);
  end loop;

  insert into public.goal_contributions (user_id, goal_id, amount, kind, contribution_date, note)
  select v_uid, (v_goal ->> x.goal_id::text)::uuid, x.amount, x.kind, x.contribution_date, x.note
  from jsonb_to_recordset(p -> 'goal_contributions') as x(goal_id uuid, amount numeric, kind text, contribution_date date, note text)
  where v_goal ? x.goal_id::text
  order by x.contribution_date;

  for r in select * from jsonb_to_recordset(p -> 'debts') as x(id uuid, person_name text, direction text, principal numeric, paid_amount numeric, due_date date, notes text) loop
    v_new := gen_random_uuid();
    insert into public.debts (id, user_id, person_name, direction, principal, paid_amount, due_date, notes)
    values (v_new, v_uid, r.person_name, r.direction, r.principal, coalesce(r.paid_amount, 0), r.due_date, r.notes);
    v_debt := v_debt || jsonb_build_object(r.id::text, v_new);
  end loop;

  insert into public.debt_payments (user_id, debt_id, amount, payment_date)
  select v_uid, (v_debt ->> x.debt_id::text)::uuid, x.amount, x.payment_date
  from jsonb_to_recordset(p -> 'debt_payments') as x(debt_id uuid, amount numeric, payment_date date)
  where v_debt ? x.debt_id::text;

  select jsonb_build_object(
    'accounts', (select count(*) from public.accounts where user_id = v_uid),
    'transactions', (select count(*) from public.transactions where user_id = v_uid),
    'goals', (select count(*) from public.savings_goals where user_id = v_uid)
  ) into v_counts;
  return v_counts;
end;
$$;
