drop policy if exists "read owned or approved bank question files" on public.tutor_bank_question_files;
create policy "read owned or approved bank question files" on public.tutor_bank_question_files
for select to authenticated using (
  public.bimbelfun_is_admin()
  or (
    exists(select 1 from public.tutors t where t.id=owner_tutor_id and t.profile_user_id=auth.uid())
    and exists(select 1 from public.tutor_bank_questions q where q.id=question_id and q.owner_tutor_id=owner_tutor_id)
  )
  or exists(
    select 1 from public.tutor_bank_access_grants g
    join public.tutors t on t.id=g.tutor_id
    where g.question_id=tutor_bank_question_files.question_id and t.profile_user_id=auth.uid()
  )
);

-- Ensure file metadata and Storage paths always belong to the question owner.
drop policy if exists "owner and admin manage bank question files" on public.tutor_bank_question_files;
create policy "owner and admin manage bank question files" on public.tutor_bank_question_files
for all to authenticated
using (
  public.bimbelfun_is_admin()
  or (
    exists(select 1 from public.tutors t where t.id=owner_tutor_id and t.profile_user_id=auth.uid())
    and exists(select 1 from public.tutor_bank_questions q where q.id=question_id and q.owner_tutor_id=owner_tutor_id)
  )
)
with check (
  public.bimbelfun_is_admin()
  or (
    exists(select 1 from public.tutors t where t.id=owner_tutor_id and t.profile_user_id=auth.uid())
    and exists(select 1 from public.tutor_bank_questions q where q.id=question_id and q.owner_tutor_id=owner_tutor_id)
  )
);

drop policy if exists "owner read tutor bank files" on storage.objects;
create policy "owner read tutor bank files" on storage.objects
for select to authenticated using (
  bucket_id='tutor-bank-files'
  and exists(
    select 1 from public.tutors t
    join public.tutor_bank_questions q on q.owner_tutor_id=t.id
    where t.id::text=(storage.foldername(name))[1]
      and q.id::text=(storage.foldername(name))[2]
      and t.profile_user_id=auth.uid()
  )
);

drop policy if exists "owner upload tutor bank files" on storage.objects;
create policy "owner upload tutor bank files" on storage.objects
for insert to authenticated with check (
  bucket_id='tutor-bank-files'
  and exists(
    select 1 from public.tutors t
    join public.tutor_bank_questions q on q.owner_tutor_id=t.id
    where t.id::text=(storage.foldername(name))[1]
      and q.id::text=(storage.foldername(name))[2]
      and t.profile_user_id=auth.uid()
  )
);

drop policy if exists "owner update tutor bank files" on storage.objects;
create policy "owner update tutor bank files" on storage.objects
for update to authenticated using (
  bucket_id='tutor-bank-files'
  and exists(
    select 1 from public.tutors t
    join public.tutor_bank_questions q on q.owner_tutor_id=t.id
    where t.id::text=(storage.foldername(name))[1]
      and q.id::text=(storage.foldername(name))[2]
      and t.profile_user_id=auth.uid()
  )
) with check (
  bucket_id='tutor-bank-files'
  and exists(
    select 1 from public.tutors t
    join public.tutor_bank_questions q on q.owner_tutor_id=t.id
    where t.id::text=(storage.foldername(name))[1]
      and q.id::text=(storage.foldername(name))[2]
      and t.profile_user_id=auth.uid()
  )
);

drop policy if exists "owner delete tutor bank files" on storage.objects;
create policy "owner delete tutor bank files" on storage.objects
for delete to authenticated using (
  bucket_id='tutor-bank-files'
  and exists(
    select 1 from public.tutors t
    join public.tutor_bank_questions q on q.owner_tutor_id=t.id
    where t.id::text=(storage.foldername(name))[1]
      and q.id::text=(storage.foldername(name))[2]
      and t.profile_user_id=auth.uid()
  )
);
