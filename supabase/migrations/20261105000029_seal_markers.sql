-- Encrypted amounts, step 3 (see docs/superpowers/plans/2026-11-05-encrypt-amounts-phase1.md).
-- Postgres has no encryption key, so anything it has to write that carries an amount (a backup restore, the
-- conversion of existing rows) writes a marker, 'plain:<paisa>', into the _enc column. The app then replaces every
-- marker with real ciphertext (seal_amounts below) and readers refuse a marker, so nothing shows or sums until it is sealed.

-- Existing rows (and any row an old writer adds while the rollout is in progress): turn the plaintext amounts into
-- markers. `pnpm encrypt:backfill` calls this first, then seals every marker. Migration 031 drops it.
create or replace function public.mark_plain_amounts()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer := 0; k integer;
begin
  update public.accounts set opening_balance_enc = 'plain:' || round(opening_balance * 100)::bigint where opening_balance_enc is null and opening_balance is not null;
  get diagnostics k = row_count; n := n + k;
  update public.transactions set amount_enc = 'plain:' || round(amount * 100)::bigint where amount_enc is null and amount is not null;
  get diagnostics k = row_count; n := n + k;
  update public.transfers set amount_enc = 'plain:' || round(amount * 100)::bigint, fee_enc = 'plain:' || round(coalesce(fee, 0) * 100)::bigint where amount_enc is null and amount is not null;
  get diagnostics k = row_count; n := n + k;
  update public.recurring_transactions set amount_enc = 'plain:' || round(amount * 100)::bigint where amount_enc is null and amount is not null;
  get diagnostics k = row_count; n := n + k;
  return n;
end;
$$;
revoke execute on function public.mark_plain_amounts() from public, anon, authenticated;
grant execute on function public.mark_plain_amounts() to service_role;
select public.mark_plain_amounts();

-- Replaces a marker with its ciphertext, for the caller's own rows only (row level security applies: this is not
-- security definer) and only where the value is still a marker, so real ciphertext can never be overwritten.
-- p_rows: [{id, enc}] ; for transfers [{id, enc, enc2}] where enc2 is the fee.
create or replace function public.seal_amounts(p_table text, p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare n integer;
begin
  if p_table = 'transactions' then
    update public.transactions t set amount_enc = x.enc
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text) where t.id = x.id and t.amount_enc like 'plain:%';
  elsif p_table = 'accounts' then
    update public.accounts t set opening_balance_enc = x.enc
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text) where t.id = x.id and t.opening_balance_enc like 'plain:%';
  elsif p_table = 'recurring_transactions' then
    update public.recurring_transactions t set amount_enc = x.enc
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text) where t.id = x.id and t.amount_enc like 'plain:%';
  elsif p_table = 'transfers' then
    update public.transfers t set amount_enc = x.enc, fee_enc = x.enc2
      from jsonb_to_recordset(p_rows) as x(id uuid, enc text, enc2 text) where t.id = x.id and t.amount_enc like 'plain:%';
  else
    raise exception 'unknown table';
  end if;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.seal_amounts(text, jsonb) from public, anon;
grant execute on function public.seal_amounts(text, jsonb) to authenticated;

-- Which users still have markers (ids only), for the one-off backfill and the worker.
create or replace function public.users_with_unsealed_amounts()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select user_id from public.accounts where opening_balance_enc like 'plain:%'
  union select user_id from public.transactions where amount_enc like 'plain:%'
  union select user_id from public.transfers where amount_enc like 'plain:%'
  union select user_id from public.recurring_transactions where amount_enc like 'plain:%';
$$;
revoke execute on function public.users_with_unsealed_amounts() from public, anon, authenticated;
grant execute on function public.users_with_unsealed_amounts() to service_role;

-- Backups restore with markers; the worker seals them straight after. Also accepts app = 'pursemind': that is what the
-- backup download has written since the rename, and the old check refused it.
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
  if p ->> 'app' not in ('hisabai', 'pursemind') or (p ->> 'version')::int <> 1 then raise exception 'unsupported backup file'; end if;

  foreach v_tbl in array array['accounts','categories','transfers','recurring_transactions','transactions','budgets','savings_goals','goal_contributions','debts','debt_payments'] loop
    if coalesce(jsonb_array_length(p -> v_tbl), 0) > 100000 then raise exception 'backup too large'; end if;
  end loop;

  delete from public.accounts where user_id = v_uid;          -- cascades transactions, transfers, recurring
  delete from public.budgets where user_id = v_uid;
  delete from public.savings_goals where user_id = v_uid;     -- cascades contributions
  delete from public.debts where user_id = v_uid;             -- cascades payments
  delete from public.notifications where user_id = v_uid;
  delete from public.categories where user_id = v_uid and not is_default;

  for r in select * from jsonb_to_recordset(p -> 'accounts') as x(id uuid, name text, type text, provider text, opening_balance numeric, currency text, account_last4 text, color text, icon text, is_active boolean, bank_name text, account_number text, account_holder text, branch_name text, bank_address text, card_last4 text, card_expiry text, card_type text, card_number text) loop
    v_new := gen_random_uuid();
    insert into public.accounts (id, user_id, name, type, provider, opening_balance_enc, currency, account_last4, color, icon, is_active, bank_name, account_number, account_holder, branch_name, bank_address, card_last4, card_expiry, card_type, card_number)
    values (v_new, v_uid, r.name, r.type, r.provider, 'plain:' || round((coalesce(r.opening_balance, 0)) * 100)::bigint, coalesce(r.currency, 'BDT'), r.account_last4, coalesce(r.color, '#10b981'), coalesce(r.icon, 'wallet'), coalesce(r.is_active, true), r.bank_name, r.account_number, r.account_holder, r.branch_name, r.bank_address, r.card_last4, r.card_expiry, r.card_type, r.card_number);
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
    insert into public.transfers (id, user_id, from_account_id, to_account_id, amount_enc, fee_enc, transfer_date, description)
    values (v_new, v_uid, (v_acc ->> r.from_account_id::text)::uuid, (v_acc ->> r.to_account_id::text)::uuid, 'plain:' || round((r.amount) * 100)::bigint, 'plain:' || round((coalesce(r.fee, 0)) * 100)::bigint, r.transfer_date, r.description);
    v_tr := v_tr || jsonb_build_object(r.id::text, v_new);
  end loop;

  for r in select * from jsonb_to_recordset(p -> 'recurring_transactions') as x(id uuid, account_id uuid, category_id uuid, type text, amount numeric, description text, frequency text, interval_count smallint, start_date date, next_run_date date, end_date date, remind_days_before smallint, is_active boolean) loop
    v_new := gen_random_uuid();
    insert into public.recurring_transactions (id, user_id, account_id, category_id, type, amount_enc, description, frequency, interval_count, start_date, next_run_date, end_date, remind_days_before, is_active)
    values (v_new, v_uid, (v_acc ->> r.account_id::text)::uuid, (v_cat ->> r.category_id::text)::uuid, r.type, 'plain:' || round((r.amount) * 100)::bigint, r.description, r.frequency, coalesce(r.interval_count, 1), r.start_date, r.next_run_date, r.end_date, coalesce(r.remind_days_before, 2), coalesce(r.is_active, true));
    v_rc := v_rc || jsonb_build_object(r.id::text, v_new);
  end loop;

  -- amounts arrive as 'plain:<paisa>' markers: Postgres has no key. The worker seals them right after (src/lib/data/seal-markers.ts).
  insert into public.transactions (user_id, account_id, type, amount_enc, is_outflow, category_id, description, transaction_date, notes, receipt_url, transfer_id, recurring_id)
  select v_uid, (v_acc ->> x.account_id::text)::uuid, x.type, 'plain:' || round((x.amount) * 100)::bigint, coalesce(x.is_outflow, false),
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
