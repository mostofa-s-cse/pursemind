-- record_debt_payment still inserted a plain `amount` into transactions, a column migration 031 dropped, so recording a
-- repayment against an account failed ("column amount of relation transactions does not exist"). The app now seals the
-- amount (it needs the new row's id first) and passes the ciphertext in; a repayment with no account is unchanged.
drop function if exists public.record_debt_payment(uuid, numeric, uuid, date);

create or replace function public.record_debt_payment(
  p_debt uuid,
  p_amount numeric,
  p_account uuid default null,
  p_date date default current_date,
  p_tx_id uuid default null,
  p_amount_enc text default null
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
    if p_tx_id is null or p_amount_enc is null then raise exception 'sealed amount required'; end if;
    insert into public.transactions (id, user_id, account_id, type, amount_enc, is_outflow, description, transaction_date)
    values (
      p_tx_id, v_uid, p_account, 'adjustment', p_amount_enc,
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
revoke execute on function public.record_debt_payment(uuid, numeric, uuid, date, uuid, text) from public, anon;
grant execute on function public.record_debt_payment(uuid, numeric, uuid, date, uuid, text) to authenticated;
