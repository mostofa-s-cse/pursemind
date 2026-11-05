-- A transfer is its own row plus two or three transaction rows. With amounts encrypted the app builds those rows
-- (it has the key, and the ids that go into each ciphertext), but they must still be written in ONE transaction so a
-- failure never leaves a transfer without legs. Postgres never needs the key: it just stores the ciphertext it is given.
-- Runs as the caller, so row level security and the composite account foreign keys apply (another user's account is refused).
-- Same request id again returns the existing transfer (a double tap or a retry creates one).
create or replace function public.create_transfer_rows(p_transfer jsonb, p_legs jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_req uuid := nullif(p_transfer ->> 'client_request_id', '')::uuid;
begin
  if (select auth.uid()) is null then raise exception 'not authenticated'; end if;
  if v_req is not null then
    select id into v_id from public.transfers where user_id = (select auth.uid()) and client_request_id = v_req;
    if found then return v_id; end if;
  end if;

  begin
    insert into public.transfers (id, user_id, from_account_id, to_account_id, amount_enc, fee_enc, transfer_date, description, client_request_id)
    select x.id, x.user_id, x.from_account_id, x.to_account_id, x.amount_enc, x.fee_enc, x.transfer_date, x.description, x.client_request_id
    from jsonb_to_record(p_transfer) as x(id uuid, user_id uuid, from_account_id uuid, to_account_id uuid, amount_enc text, fee_enc text, transfer_date date, description text, client_request_id uuid)
    returning id into v_id;
  exception when unique_violation then
    -- a concurrent duplicate won the race: return its transfer
    select id into v_id from public.transfers where user_id = (select auth.uid()) and client_request_id = v_req;
    if v_id is null then raise; end if;
    return v_id;
  end;

  insert into public.transactions (id, user_id, account_id, type, amount_enc, is_outflow, category_id, description, transaction_date, transfer_id)
  select x.id, x.user_id, x.account_id, x.type, x.amount_enc, coalesce(x.is_outflow, false), x.category_id, x.description, x.transaction_date, x.transfer_id
  from jsonb_to_recordset(p_legs) as x(id uuid, user_id uuid, account_id uuid, type text, amount_enc text, is_outflow boolean, category_id uuid, description text, transaction_date date, transfer_id uuid);

  return v_id;
end;
$$;
revoke execute on function public.create_transfer_rows(jsonb, jsonb) from public, anon;
grant execute on function public.create_transfer_rows(jsonb, jsonb) to authenticated;
