-- Bimbel Fun: tutor self-service attendance is allowed only on the actual scheduled weekday.
-- Admin corrections remain available through the existing admin RLS policy/UI.
-- Use Jakarta local date to match the website's Indonesian local calendar.

drop policy if exists "attendance tutor insert own" on public.attendance_records;
create policy "attendance tutor insert own"
  on public.attendance_records
  for insert
  to authenticated
  with check (
    attendance_date = (now() at time zone 'Asia/Jakarta')::date
    and exists (
      select 1
      from public.tutors t
      join public.class_tutors ct on ct.tutor_id = t.id and ct.is_active = true
      join public.schedules s on s.class_id = ct.class_id
      where t.id = attendance_records.tutor_id
        and t.profile_user_id = auth.uid()
        and s.id = attendance_records.schedule_id
        and s.day_of_week = extract(dow from attendance_records.attendance_date)::integer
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
        and s.day_of_week = extract(dow from attendance_records.attendance_date)::integer
    )
    and student_id is not null
    and public.bimbelfun_tutor_student_in_class(student_id, schedule_id)
    and nullif(trim(both from teaching_address), '') is not null
  );

-- Prevent a tutor from changing an existing attendance date to another date.
-- Admins retain the ability to correct dates manually.
create or replace function public.bimbelfun_prevent_tutor_attendance_date_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not public.bimbelfun_is_admin()
     and new.attendance_date is distinct from old.attendance_date then
    raise exception 'Tentor tidak dapat mengubah tanggal presensi. Hubungi Admin melalui WhatsApp.';
  end if;
  return new;
end;
$$;

drop trigger if exists bimbelfun_prevent_tutor_attendance_date_change
  on public.attendance_records;
create trigger bimbelfun_prevent_tutor_attendance_date_change
before update of attendance_date on public.attendance_records
for each row
execute function public.bimbelfun_prevent_tutor_attendance_date_change();

grant select, insert, update on public.attendance_records to authenticated;
