-- Bimbel Fun: align tutor attendance policies with the current Kelas & Jadwal flow.
-- Paket Pertemuan is no longer part of the attendance workflow. Keep historical
-- package_id values intact; simply stop requiring a package for new attendance.
-- The teaching address is copied from students.address and GPS is not collected.

drop policy if exists "attendance tutor insert own" on public.attendance_records;
create policy "attendance tutor insert own"
  on public.attendance_records
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.tutors t
      join public.class_tutors ct on ct.tutor_id = t.id and ct.is_active = true
      join public.schedules s on s.class_id = ct.class_id
      where t.id = attendance_records.tutor_id
        and t.profile_user_id = auth.uid()
        and s.id = attendance_records.schedule_id
    )
    and student_id is not null
    and public.bimbelfun_tutor_student_in_class(student_id, schedule_id)
    and nullif(trim(both from teaching_address), '') is not null
  );

drop policy if exists "attendance tutor update own" on public.attendance_records;
create policy "attendance tutor update own"
  on public.attendance_records
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.tutors t
      where t.id = attendance_records.tutor_id
        and t.profile_user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1
      from public.tutors t
      join public.class_tutors ct on ct.tutor_id = t.id and ct.is_active = true
      join public.schedules s on s.class_id = ct.class_id
      where t.id = attendance_records.tutor_id
        and t.profile_user_id = auth.uid()
        and s.id = attendance_records.schedule_id
    )
    and student_id is not null
    and public.bimbelfun_tutor_student_in_class(student_id, schedule_id)
    and nullif(trim(both from teaching_address), '') is not null
  );

grant select, insert, update on public.attendance_records to authenticated;
