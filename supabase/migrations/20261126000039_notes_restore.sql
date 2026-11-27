-- Notes and todos in backup and restore.
-- A restore writes note text as markers, 'plain:' + base64url of the text, because Postgres has no encryption key
-- (same idea as the amount markers of migration 029); the app replaces them with ciphertext through seal_notes right
-- after, and readers refuse a marker.

create or replace function public.seal_notes(p_rows jsonb)
returns integer
language plpgsql
set search_path = ''
as $$
declare n integer;
begin
  -- Not security definer: row level security limits this to the caller's own notes, and only a column that is still a
  -- marker can be replaced, so real ciphertext is never overwritten.
  update public.notes t set
    title_enc = case when t.title_enc like 'plain:%' then x.title_enc else t.title_enc end,
    body_enc = case when t.body_enc like 'plain:%' then x.body_enc else t.body_enc end
  from jsonb_to_recordset(p_rows) as x(id uuid, title_enc text, body_enc text)
  where t.id = x.id and (t.title_enc like 'plain:%' or t.body_enc like 'plain:%');
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke execute on function public.seal_notes(jsonb) from public, anon;
grant execute on function public.seal_notes(jsonb) to authenticated;

-- The sweep that seals leftovers finds users through this function: it now sees note markers too.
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
  union select user_id from public.recurring_transactions where amount_enc like 'plain:%'
  union select user_id from public.transaction_splits where amount_enc like 'plain:%'
  union select user_id from public.notes where title_enc like 'plain:%' or body_enc like 'plain:%';
$$;

CREATE OR REPLACE FUNCTION public.restore_backup(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  v_uid uuid := auth.uid();
  r record;
  v_new uuid;
  v_acc jsonb := '{}'; v_cat jsonb := '{}'; v_tr jsonb := '{}'; v_rc jsonb := '{}'; v_goal jsonb := '{}'; v_debt jsonb := '{}'; v_nf jsonb := '{}'; v_tx jsonb;
  v_counts jsonb;
  v_tbl text;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p ->> 'app' not in ('hisabai', 'pursemind') or (p ->> 'version')::int <> 1 then raise exception 'unsupported backup file'; end if;

  foreach v_tbl in array array['accounts','categories','transfers','recurring_transactions','transactions','budgets','savings_goals','goal_contributions','debts','debt_payments','transaction_splits','note_folders','notes','todos'] loop
    if coalesce(jsonb_array_length(p -> v_tbl), 0) > 100000 then raise exception 'backup too large'; end if;
  end loop;

  delete from public.accounts where user_id = v_uid;
  delete from public.budgets where user_id = v_uid;
  delete from public.savings_goals where user_id = v_uid;
  delete from public.debts where user_id = v_uid;
  delete from public.notifications where user_id = v_uid;
  delete from public.notes where user_id = v_uid;
  delete from public.note_folders where user_id = v_uid;
  delete from public.todos where user_id = v_uid;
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

  select coalesce(jsonb_object_agg(x.id::text, gen_random_uuid()), '{}') into v_tx
  from jsonb_to_recordset(p -> 'transactions') as x(id uuid) where x.id is not null;

  insert into public.transactions (id, user_id, account_id, type, amount_enc, is_outflow, category_id, description, transaction_date, notes, receipt_url, transfer_id, recurring_id)
  select coalesce((v_tx ->> x.id::text)::uuid, gen_random_uuid()), v_uid, (v_acc ->> x.account_id::text)::uuid, x.type, 'plain:' || round((x.amount) * 100)::bigint, coalesce(x.is_outflow, false),
         (v_cat ->> x.category_id::text)::uuid, x.description, x.transaction_date, x.notes,
         case when x.receipt_url like v_uid::text || '/%' then x.receipt_url end,
         (v_tr ->> x.transfer_id::text)::uuid, (v_rc ->> x.recurring_id::text)::uuid
  from jsonb_to_recordset(p -> 'transactions') as x(id uuid, account_id uuid, type text, amount numeric, is_outflow boolean, category_id uuid, description text, transaction_date date, notes text, receipt_url text, transfer_id uuid, recurring_id uuid);

  insert into public.transaction_splits (user_id, transaction_id, category_id, account_id, amount_enc, position)
  select v_uid, (v_tx ->> x.transaction_id::text)::uuid, (v_cat ->> x.category_id::text)::uuid, (v_acc ->> x.account_id::text)::uuid, 'plain:' || round((x.amount) * 100)::bigint, coalesce(x.position, 0)
  from jsonb_to_recordset(p -> 'transaction_splits') as x(transaction_id uuid, category_id uuid, account_id uuid, amount numeric, position smallint)
  where v_tx ? x.transaction_id::text;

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

  for r in select * from jsonb_to_recordset(p -> 'note_folders') as x(id uuid, name text, created_at timestamptz) loop
    v_new := gen_random_uuid();
    insert into public.note_folders (id, user_id, name, created_at) values (v_new, v_uid, r.name, coalesce(r.created_at, now()));
    v_nf := v_nf || jsonb_build_object(r.id::text, v_new);
  end loop;

  -- Notes carry markers ('plain:' + base64url of the text): Postgres has no key. The app seals them right after (seal_notes).
  insert into public.notes (user_id, folder_id, title_enc, body_enc, pinned, created_at, updated_at)
  select v_uid, (v_nf ->> x.folder_id::text)::uuid, 'plain:' || translate(encode(convert_to(coalesce(x.title, ''), 'UTF8'), 'base64'), E'+/=\n', '-_'), 'plain:' || translate(encode(convert_to(coalesce(x.body, ''), 'UTF8'), 'base64'), E'+/=\n', '-_'),
         coalesce(x.pinned, false), coalesce(x.created_at, now()), coalesce(x.updated_at, now())
  from jsonb_to_recordset(p -> 'notes') as x(id uuid, folder_id uuid, title text, body text, pinned boolean, created_at timestamptz, updated_at timestamptz);

  insert into public.todos (user_id, title, due_date, done, done_at, created_at)
  select v_uid, x.title, x.due_date, coalesce(x.done, false), x.done_at, coalesce(x.created_at, now())
  from jsonb_to_recordset(p -> 'todos') as x(id uuid, title text, due_date date, done boolean, done_at timestamptz, created_at timestamptz);

  select jsonb_build_object(
    'accounts', (select count(*) from public.accounts where user_id = v_uid),
    'transactions', (select count(*) from public.transactions where user_id = v_uid),
    'goals', (select count(*) from public.savings_goals where user_id = v_uid)
  ) into v_counts;
  return v_counts;
end;
$function$;
