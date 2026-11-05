-- Markers and sealing (migration 029): a restore writes 'plain:<paisa>' markers, seal_amounts swaps them for
-- ciphertext for the caller's own rows only and never overwrites real ciphertext. Rolled back at the end.
-- docker exec -i supabase_db_hisabai psql -U postgres -v ON_ERROR_STOP=1 -q < supabase/tests/amount-sealing.test.sql
begin;
create temp table results (name text, ok boolean);
grant all on results to public;
create or replace function pg_temp.check(name text, ok boolean) returns void language sql as $$ insert into results values (name, coalesce(ok, false)) $$;
create temp table counts (k text, n integer);
grant all on counts to public;
create or replace function pg_temp.denied(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(uid uuid) returns void language sql as $$
  select set_config('request.jwt.claim.sub', uid::text, true), set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true) $$;

insert into auth.users (id, email) values
  ('7d000000-0000-0000-0000-000000000001', 'seal1@test.local'), ('7d000000-0000-0000-0000-000000000002', 'seal2@test.local');
set local role authenticated;
select pg_temp.as_user('7d000000-0000-0000-0000-000000000001');

select public.restore_backup(jsonb_build_object('app', 'pursemind', 'version', 1,
  'accounts', jsonb_build_array(jsonb_build_object('id', '7d000000-0000-0000-0000-0000000000a1', 'name', 'A', 'type', 'bank', 'opening_balance', 1000.5),
                                jsonb_build_object('id', '7d000000-0000-0000-0000-0000000000a2', 'name', 'B', 'type', 'cash', 'opening_balance', 0)),
  'transfers', jsonb_build_array(jsonb_build_object('id', '7d000000-0000-0000-0000-0000000000f1', 'from_account_id', '7d000000-0000-0000-0000-0000000000a1', 'to_account_id', '7d000000-0000-0000-0000-0000000000a2', 'amount', 50, 'fee', 1.25, 'transfer_date', '2026-10-01')),
  'transactions', jsonb_build_array(jsonb_build_object('account_id', '7d000000-0000-0000-0000-0000000000a1', 'type', 'income', 'amount', 12.34, 'transaction_date', '2026-10-02'))));

select pg_temp.check('a restore writes markers in paisa, never a plaintext amount',
  (select bool_and(amount_enc like 'plain:%' and amount is null) from public.transactions)
  and (select opening_balance_enc = 'plain:100050' and opening_balance is null from public.accounts where name = 'A')
  and (select amount_enc = 'plain:5000' and fee_enc = 'plain:125' and amount is null and fee is null from public.transfers)
  and (select amount_enc = 'plain:1234' from public.transactions where type = 'income'));

insert into counts select 'seal_amounts swaps a marker for ciphertext', public.seal_amounts('transactions', (select jsonb_agg(jsonb_build_object('id', id, 'enc', 'v1.sealed.x.y')) from public.transactions where type = 'income'));
select pg_temp.check('seal_amounts swaps a marker for ciphertext', (select n = 1 from counts where k = 'seal_amounts swaps a marker for ciphertext') and (select amount_enc = 'v1.sealed.x.y' from public.transactions where type = 'income'));
insert into counts select 'it never overwrites real ciphertext', public.seal_amounts('transactions', (select jsonb_agg(jsonb_build_object('id', id, 'enc', 'v1.other.x.y')) from public.transactions where type = 'income'));
select pg_temp.check('it never overwrites real ciphertext', (select n = 0 from counts where k = 'it never overwrites real ciphertext') and (select amount_enc = 'v1.sealed.x.y' from public.transactions where type = 'income'));
insert into counts select 'transfers seal amount and fee together', public.seal_amounts('transfers', (select jsonb_agg(jsonb_build_object('id', id, 'enc', 'v1.a.a.a', 'enc2', 'v1.b.b.b')) from public.transfers));
select pg_temp.check('transfers seal amount and fee together', (select n = 1 from counts where k = 'transfers seal amount and fee together') and (select amount_enc = 'v1.a.a.a' and fee_enc = 'v1.b.b.b' from public.transfers));
insert into counts select 'accounts seal the opening balance', public.seal_amounts('accounts', (select jsonb_agg(jsonb_build_object('id', id, 'enc', 'v1.o.o.o')) from public.accounts));
select pg_temp.check('accounts seal the opening balance', (select n = 2 from counts where k = 'accounts seal the opening balance') and (select bool_and(opening_balance_enc = 'v1.o.o.o') from public.accounts));

select pg_temp.as_user('7d000000-0000-0000-0000-000000000002');
select pg_temp.check('another user cannot seal (or even see) these rows',
  public.seal_amounts('accounts', jsonb_build_array(jsonb_build_object('id', '7d000000-0000-0000-0000-0000000000a1', 'enc', 'v1.x.x.x'))) = 0);
select pg_temp.check('an unknown table is refused', pg_temp.denied($$select public.seal_amounts('profiles', '[]'::jsonb)$$));

select name, case when ok then 'PASS' else 'FAIL' end from results;
do $$ begin if exists (select 1 from results where not ok) then raise exception 'amount-sealing checks failed'; end if; end $$;
rollback;
