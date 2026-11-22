-- Backfill for 036: lines saved before per-line accounts get their transaction's account.
-- Only fills NULLs, never deletes or changes an amount, safe to run twice. The app already treats a null line
-- account as the transaction's account, so balances are identical before and after.
update public.transaction_splits s
   set account_id = t.account_id
  from public.transactions t
 where t.id = s.transaction_id
   and t.user_id = s.user_id
   and s.account_id is null;
