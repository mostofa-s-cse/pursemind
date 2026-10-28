-- Lists accounts whose stored balance differs from opening_balance + sum(transactions). Should return no rows.
select u.email, count(*) as accounts_with_drift
from public.accounts a join auth.users u on u.id = a.user_id
where a.current_balance is distinct from a.opening_balance + coalesce((select sum(t.signed_amount) from public.transactions t where t.account_id = a.id), 0)
group by u.email order by 2 desc limit 5;
