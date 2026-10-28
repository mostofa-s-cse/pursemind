-- Removes every bench user and (by cascade) all their data.
delete from auth.users where email like '%@bench.test';
vacuum analyze public.transactions;
