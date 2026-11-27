-- Sealing a restored note (seal_notes) is an UPDATE, and the generic updated_at trigger turned every restored note's
-- edit date into "now". While a note still carries a restore marker the edit date from the backup file is kept; every
-- other update moves it to now as before.
create or replace function public.notes_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.title_enc like 'plain:%' or old.body_enc like 'plain:%' then
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.notes_set_updated_at() from public, anon, authenticated;

drop trigger notes_updated_at on public.notes;
create trigger notes_updated_at before update on public.notes
  for each row execute function public.notes_set_updated_at();
