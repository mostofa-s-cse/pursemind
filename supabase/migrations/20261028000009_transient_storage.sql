-- Private buckets for background-job files. Both hold short-lived data (a generated export waiting to be downloaded,
-- an uploaded backup waiting to be restored); the worker deletes them after 24 h. Files live under <user id>/ and
-- only that user can read, write or delete them, so the worker can act as the user instead of using the service role.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('exports', 'exports', false, 52428800, array['text/csv', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/pdf']),
  ('imports', 'imports', false, 26214400, array['application/json'])
on conflict (id) do nothing;

create policy transient_files_select on storage.objects for select to authenticated
  using (bucket_id in ('exports', 'imports') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy transient_files_insert on storage.objects for insert to authenticated
  with check (bucket_id in ('exports', 'imports') and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy transient_files_delete on storage.objects for delete to authenticated
  using (bucket_id in ('exports', 'imports') and (storage.foldername(name))[1] = (select auth.uid())::text);
