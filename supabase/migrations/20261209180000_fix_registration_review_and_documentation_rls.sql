-- Correct the Tutor documentation policy to call the existing one-argument
-- assignment helper, and make Admin approval duplicate checks work without a phone.
drop policy if exists "tutor manage own activity documentation" on public.tutor_activity_documentation;
create policy "tutor manage own activity documentation" on public.tutor_activity_documentation
for all to authenticated
using (
  exists (
    select 1 from public.tutors t
    where t.id = tutor_id and t.profile_user_id = auth.uid()
  )
)
with check (
  exists (
    select 1 from public.tutors t
    where t.id = tutor_id and t.profile_user_id = auth.uid()
  )
  and (
    student_id is null
    or public.bimbelfun_tutor_has_student(student_id)
  )
);

create or replace function public.bimbelfun_admin_review_student_registration(
  p_request_id uuid,
  p_approve boolean,
  p_admin_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.student_registration_requests%rowtype;
  v_student_id uuid;
  v_phone text;
  v_guardian text;
begin
  if not public.bimbelfun_is_admin() then
    raise exception 'Hanya Admin yang dapat memverifikasi pendaftaran.';
  end if;

  select * into v_request
  from public.student_registration_requests
  where id = p_request_id
  for update;

  if not found then
    raise exception 'Pengajuan pendaftaran tidak ditemukan.';
  end if;
  if v_request.status <> 'pending' then
    raise exception 'Pengajuan ini sudah diproses.';
  end if;

  if p_approve then
    v_phone := regexp_replace(coalesce(v_request.guardian_phone, ''), '[^0-9]', '', 'g');
    v_guardian := lower(trim(coalesce(v_request.guardian_name, '')));

    if exists (
      select 1
      from public.students s
      where lower(trim(s.full_name)) = lower(trim(v_request.full_name))
        and lower(coalesce(s.status, 'aktif')) not in ('off', 'nonaktif', 'inactive')
        and (
          (
            nullif(v_phone, '') is not null
            and regexp_replace(coalesce(s.guardian_phone, ''), '[^0-9]', '', 'g') = v_phone
          )
          or (
            nullif(v_phone, '') is null
            and nullif(v_guardian, '') is not null
            and lower(trim(coalesce(s.guardian_name, ''))) = v_guardian
          )
        )
    ) then
      raise exception 'Murid dengan nama dan data wali tersebut sudah ada di database.';
    end if;

    insert into public.students (
      full_name, gender, education_level, school_name,
      guardian_name, guardian_phone, address, status
    ) values (
      v_request.full_name, v_request.gender, v_request.education_level,
      v_request.school_name, v_request.guardian_name, v_request.guardian_phone,
      v_request.address, 'aktif'
    )
    returning id into v_student_id;

    if v_request.source = 'tutor' and v_request.submitted_by_tutor_id is not null then
      insert into public.tutor_students(tutor_id, student_id)
      values (v_request.submitted_by_tutor_id, v_student_id)
      on conflict do nothing;
    end if;

    update public.student_registration_requests
    set status = 'approved',
        approved_student_id = v_student_id,
        admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
        reviewed_at = now(),
        reviewed_by = auth.uid()
    where id = p_request_id;

    return v_student_id;
  end if;

  update public.student_registration_requests
  set status = 'rejected',
      admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_request_id;

  return null;
end;
$$;

revoke all on function public.bimbelfun_admin_review_student_registration(uuid, boolean, text) from public, anon;
grant execute on function public.bimbelfun_admin_review_student_registration(uuid, boolean, text) to authenticated;
