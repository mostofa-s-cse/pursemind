-- Phase 1: health probe, tamper-resistant audit log, idempotency keys for money writes.

-- ---------------------------------------------------------------------------
-- health probe (anon-callable, returns nothing sensitive)
-- ---------------------------------------------------------------------------
create or replace function public.health()
returns integer
language sql
stable
set search_path = ''
as $$ select 1 $$;
grant execute on function public.health() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- audit log: users may read their own trail; nobody can write except through write_audit()
-- ---------------------------------------------------------------------------
create table public.audit_log (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  event text not null check (event in ('signup', 'login', 'logout_all', 'password_changed', 'export', 'backup_download', 'restore')),
  ip text,
  user_agent text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now(),
  check (octet_length(meta::text) <= 2000)
);
create index audit_log_user_idx on public.audit_log (user_id, created_at desc);

alter table public.audit_log enable row level security;
create policy audit_log_read_own on public.audit_log for select to authenticated
  using (user_id = (select auth.uid()));
revoke insert, update, delete on public.audit_log from authenticated;

create or replace function public.write_audit(p_event text, p_ip text default null, p_user_agent text default null, p_meta jsonb default '{}')
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  insert into public.audit_log (user_id, event, ip, user_agent, meta)
  values (auth.uid(), p_event, left(p_ip, 64), left(p_user_agent, 300), coalesce(p_meta, '{}'));
end;
$$;
revoke execute on function public.write_audit(text, text, text, jsonb) from public, anon;
grant execute on function public.write_audit(text, text, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- idempotency: a retried or double-clicked request must not create a second row
-- ---------------------------------------------------------------------------
alter table public.transactions add column client_request_id uuid;
create unique index transactions_request_idx on public.transactions (user_id, client_request_id) where client_request_id is not null;

alter table public.transfers add column client_request_id uuid;
create unique index transfers_request_idx on public.transfers (user_id, client_request_id) where client_request_id is not null;

drop function public.create_transfer(uuid, uuid, numeric, numeric, date, text);

create or replace function public.create_transfer(
  p_from uuid,
  p_to uuid,
  p_amount numeric,
  p_fee numeric default 0,
  p_date date default current_date,
  p_description text default null,
  p_request_id uuid default null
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

  if p_request_id is not null then
    select id into v_id from public.transfers where user_id = v_uid and client_request_id = p_request_id;
    if found then return v_id; end if;
  end if;

  begin
    insert into public.transfers (user_id, from_account_id, to_account_id, amount, fee, transfer_date, description, client_request_id)
    values (v_uid, p_from, p_to, p_amount, coalesce(p_fee, 0), p_date, p_description, p_request_id)
    returning id into v_id;
  exception when unique_violation then
    -- a concurrent duplicate won the race; return its result
    select id into v_id from public.transfers where user_id = v_uid and client_request_id = p_request_id;
    return v_id;
  end;

  insert into public.transactions (user_id, account_id, type, amount, is_outflow, description, transaction_date, transfer_id)
  values
    (v_uid, p_from, 'transfer', p_amount, true,  p_description, p_date, v_id),
    (v_uid, p_to,   'transfer', p_amount, false, p_description, p_date, v_id);

  if coalesce(p_fee, 0) > 0 then
    select id into v_fee_cat from public.categories where user_id = v_uid and slug = 'transfer-fees';
    insert into public.transactions (user_id, account_id, type, amount, category_id, description, transaction_date, transfer_id)
    values (v_uid, p_from, 'expense', p_fee, v_fee_cat, 'Transfer fee', p_date, v_id);
  end if;

  return v_id;
end;
$$;

revoke execute on function public.create_transfer(uuid, uuid, numeric, numeric, date, text, uuid) from public, anon;
grant execute on function public.create_transfer(uuid, uuid, numeric, numeric, date, text, uuid) to authenticated;
