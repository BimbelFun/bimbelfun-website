-- Private photo documentation uploaded by each Tutor.
create table if not exists public.tutor_activity_documentation (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutors(id) on delete cascade,
  student_id uuid references public.students(id) on delete set null,
  title text not null check (length(trim(title)) between 2 and 150),
  description text,
  activity_date date not null default current_date,
  file_path text not null,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp')),
  file_size bigint not null check (file_size > 0 and file_size <= 8388608),
  created_at timestamptz not null default now()
);
create index if not exists tutor_activity_documentation_tutor_date_idx
  on public.tutor_activity_documentation(tutor_id,activity_date desc);
alter table public.tutor_activity_documentation enable row level security;
drop policy if exists "admin manage tutor activity documentation" on public.tutor_activity_documentation;
create policy "admin manage tutor activity documentation" on public.tutor_activity_documentation
for all to authenticated using (public.bimbelfun_is_admin()) with check (public.bimbelfun_is_admin());
drop policy if exists "tutor manage own activity documentation" on public.tutor_activity_documentation;
create policy "tutor manage own activity documentation" on public.tutor_activity_documentation
for all to authenticated using (
  exists(select 1 from public.tutors t where t.id=tutor_id and t.profile_user_id=auth.uid())
) with check (
  exists(select 1 from public.tutors t where t.id=tutor_id and t.profile_user_id=auth.uid())
  and (student_id is null or public.bimbelfun_tutor_has_student(tutor_id,student_id))
);
grant select,insert,update,delete on public.tutor_activity_documentation to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('tutor-activity-docs','tutor-activity-docs',false,8388608,array['image/jpeg','image/png','image/webp'])
on conflict(id) do update set public=false,file_size_limit=8388608,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

drop policy if exists "admin manage tutor activity files" on storage.objects;
create policy "admin manage tutor activity files" on storage.objects
for all to authenticated using (bucket_id='tutor-activity-docs' and public.bimbelfun_is_admin())
with check (bucket_id='tutor-activity-docs' and public.bimbelfun_is_admin());
drop policy if exists "tutor upload own activity files" on storage.objects;
create policy "tutor upload own activity files" on storage.objects
for insert to authenticated with check (
  bucket_id='tutor-activity-docs'
  and (storage.foldername(name))[1] in (select t.id::text from public.tutors t where t.profile_user_id=auth.uid())
);
drop policy if exists "tutor read own activity files" on storage.objects;
create policy "tutor read own activity files" on storage.objects
for select to authenticated using (
  bucket_id='tutor-activity-docs'
  and (storage.foldername(name))[1] in (select t.id::text from public.tutors t where t.profile_user_id=auth.uid())
);
drop policy if exists "tutor delete own activity files" on storage.objects;
create policy "tutor delete own activity files" on storage.objects
for delete to authenticated using (
  bucket_id='tutor-activity-docs'
  and (storage.foldername(name))[1] in (select t.id::text from public.tutors t where t.profile_user_id=auth.uid())
);
