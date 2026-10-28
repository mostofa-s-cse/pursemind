-- Deleting an auth user cascades through the user's rows as supabase_auth_admin, which has no privileges on the
-- public tables. The balance triggers fired by that cascade must therefore run as the function owner, otherwise
-- account deletion fails with "Database error deleting user". search_path is already pinned to '' on both.
alter function public.apply_transaction_balance() security definer;
alter function public.apply_goal_contribution() security definer;
