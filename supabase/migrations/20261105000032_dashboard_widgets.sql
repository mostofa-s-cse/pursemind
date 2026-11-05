-- Which dashboard widgets a user has hidden, so the layout follows them to every device. Stored as a small JSON
-- object ({"hidden": ["goals", ...]}); null means the default layout. The app only writes ids it knows.
alter table public.profiles
  add column dashboard_widgets jsonb
  check (dashboard_widgets is null or (jsonb_typeof(dashboard_widgets) = 'object' and octet_length(dashboard_widgets::text) <= 1000));

-- Profiles are updated column by column (see migrations 013 and 021); this is one more preference.
grant update (dashboard_widgets) on public.profiles to authenticated;
