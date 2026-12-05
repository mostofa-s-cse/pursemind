-- Weekly and monthly summary notifications ("summary") and, later, notes that the assistant's advice is ready ("ai_summary").
alter table public.notifications drop constraint notifications_type_check;
alter table public.notifications add constraint notifications_type_check
  check (type in ('budget_warning', 'budget_exceeded', 'bill_due', 'goal_reached', 'debt_due', 'todo_due', 'summary', 'ai_summary', 'system'));

-- The assistant's advice on a finished week or month. One per user and period, so a period is never written twice.
alter table public.financial_insights drop constraint financial_insights_kind_check;
alter table public.financial_insights add constraint financial_insights_kind_check
  check (kind in ('monthly_analysis', 'savings_tips', 'forecast', 'chat', 'weekly_summary', 'monthly_summary'));
create unique index financial_insights_summary_period_idx on public.financial_insights (user_id, kind, period_start)
  where kind in ('weekly_summary', 'monthly_summary');
