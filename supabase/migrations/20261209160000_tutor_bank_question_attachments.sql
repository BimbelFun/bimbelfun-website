-- Attach PDF, Word, and PowerPoint files to Tutor Bank Soal entries.
alter table public.tutor_bank_questions alter column question_text drop not null;
create table if not exists public.tutor_bank_question_files (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null unique references public.tutor_bank_questions(id) on delete cascade,
  owner_tutor_id uuid not null references public.tutors(id) on delete cascade,
  file_path text not null,
  file_name text not null,
  mime_type text not null check (mime_type in (
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  )),
  file_size bigint not null check (file_size > 0 and file_size <= 20971520),
  uploaded_at timestamptz not null default now()
);
alter table public.tutor_bank_question_files enable row level security;
drop policy if exists "read owned or approved bank question files" on public.tutor_bank_question_files;
create policy "read owned or approved bank question files" on public.tutor_bank_question_files
for select to authenticated using (
  public.bimbelfun_is_admin()
  or exists(select 1 from public.tutors t where t.id=owner_tutor_id and t.profile_user_id=auth.uid())
  or exists(select 1 from public.tutor_bank_access_grants g join public.tutors t on t.id=g.tutor_id
    where g.question_id=tutor_bank_question_files.question_id and t.profile_user_id=auth.uid())
);
drop policy if exists "owner and admin manage bank question files" on public.tutor_bank_question_files;
create policy "owner and admin manage bank question files" on public.tutor_bank_question_files
for all to authenticated using (
  public.bimbelfun_is_admin()
  or exists(select 1 from public.tutors t where t.id=owner_tutor_id and t.profile_user_id=auth.uid())
) with check (
  public.bimbelfun_is_admin()
  or exists(select 1 from public.tutors t where t.id=owner_tutor_id and t.profile_user_id=auth.uid())
);
grant select,insert,update,delete on public.tutor_bank_question_files to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tutor-bank-files','tutor-bank-files',false,20971520,array[
'application/pdf','application/msword',
'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
'application/vnd.ms-powerpoint',
'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict(id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;

drop policy if exists "admin manage tutor bank files" on storage.objects;
create policy "admin manage tutor bank files" on storage.objects
for all to authenticated using(bucket_id='tutor-bank-files' and public.bimbelfun_is_admin())
with check(bucket_id='tutor-bank-files' and public.bimbelfun_is_admin());
drop policy if exists "owner read tutor bank files" on storage.objects;
create policy "owner read tutor bank files" on storage.objects
for select to authenticated using(
  bucket_id='tutor-bank-files'
  and exists(select 1 from public.tutors t where t.id=(storage.foldername(name))[1]::uuid and t.profile_user_id=auth.uid())
);
drop policy if exists "owner upload tutor bank files" on storage.objects;
create policy "owner upload tutor bank files" on storage.objects
for insert to authenticated with check(
  bucket_id='tutor-bank-files'
  and exists(select 1 from public.tutors t where t.id=(storage.foldername(name))[1]::uuid and t.profile_user_id=auth.uid())
  and exists(select 1 from public.tutor_bank_questions q where q.id=(storage.foldername(name))[2]::uuid and q.owner_tutor_id=(storage.foldername(name))[1]::uuid)
);
drop policy if exists "owner update tutor bank files" on storage.objects;
create policy "owner update tutor bank files" on storage.objects
for update to authenticated using(
  bucket_id='tutor-bank-files'
  and exists(select 1 from public.tutors t where t.id=(storage.foldername(name))[1]::uuid and t.profile_user_id=auth.uid())
) with check(
  bucket_id='tutor-bank-files'
  and exists(select 1 from public.tutors t where t.id=(storage.foldername(name))[1]::uuid and t.profile_user_id=auth.uid())
);
drop policy if exists "owner delete tutor bank files" on storage.objects;
create policy "owner delete tutor bank files" on storage.objects
for delete to authenticated using(
  bucket_id='tutor-bank-files'
  and exists(select 1 from public.tutors t where t.id=(storage.foldername(name))[1]::uuid and t.profile_user_id=auth.uid())
);
drop policy if exists "approved tutor read shared bank files" on storage.objects;
create policy "approved tutor read shared bank files" on storage.objects
for select to authenticated using(
  bucket_id='tutor-bank-files'
  and exists(
    select 1 from public.tutor_bank_access_grants g
    join public.tutors t on t.id=g.tutor_id
    where g.question_id=(storage.foldername(name))[2]::uuid and t.profile_user_id=auth.uid()
  )
);
