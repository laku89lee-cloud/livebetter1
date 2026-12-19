-- =====================================================================
--  READY-MADE PDF FOR A GUIDE
--  Run once: Supabase > SQL Editor > New query > paste > Run.
--  (Needs add-guides.sql to have been run before. New projects already
--  get this from schema.sql.)
--
--  The PDF files go into a PRIVATE storage folder. Only the admin can
--  upload, and only people who unlocked that guide can open its PDF.
-- =====================================================================

alter table public.guides add column if not exists pdf_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('guide-pdfs', 'guide-pdfs', false, 52428800, array['application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = 52428800, allowed_mime_types = array['application/pdf'];

drop policy if exists "Admin manages guide pdfs" on storage.objects;
create policy "Admin manages guide pdfs" on storage.objects
  for all to authenticated
  using (bucket_id = 'guide-pdfs' and public.is_admin())
  with check (bucket_id = 'guide-pdfs' and public.is_admin());

-- A PDF is stored as <guide id>/guide.pdf, so the first folder name is the guide id
drop policy if exists "Access holders read guide pdfs" on storage.objects;
create policy "Access holders read guide pdfs" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'guide-pdfs'
    and exists (select 1 from public.guide_access a
                where a.user_id = auth.uid() and a.guide_id::text = (storage.foldername(name))[1])
  );
