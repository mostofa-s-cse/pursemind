-- The edit date of a note is when its text last changed. Pinning, moving to a folder, trashing and restoring used to move
-- it to now as well, so a pinned note looked freshly edited. Only a change to the title or the body moves it now. While a
-- note still carries a restore marker the date from the backup file is kept (sealing changes the text columns).
create or replace function public.notes_set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.title_enc is not distinct from old.title_enc and new.body_enc is not distinct from old.body_enc then
    new.updated_at := old.updated_at;
  elsif old.title_enc like 'plain:%' or old.body_enc like 'plain:%' then
    new.updated_at := old.updated_at;
  else
    new.updated_at := now();
  end if;
  return new;
end;
$$;
revoke execute on function public.notes_set_updated_at() from public, anon, authenticated;
