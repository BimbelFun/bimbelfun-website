-- Formulir mandiri Tentor untuk mendaftarkan murid baru.
-- Additive only: tidak mengubah atau menghapus data lama.
create or replace function public.bimbelfun_tutor_create_student(
  p_full_name text,
  p_gender text default null,
  p_education_level text default null,
  p_school_name text default null,
  p_guardian_name text default null,
  p_guardian_phone text default null,
  p_address text default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tutor_id uuid;
  v_student_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Silakan login terlebih dahulu.';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and lower(p.role) = 'tentor'
  ) then
    raise exception 'Hanya akun Tentor yang dapat mendaftarkan murid.';
  end if;

  select t.id into v_tutor_id
  from public.tutors t
  where t.profile_user_id = auth.uid();

  if v_tutor_id is null then
    raise exception 'Akun Tentor belum terhubung dengan data Tentor. Hubungi Admin.';
  end if;

  if nullif(trim(p_full_name), '') is null then
    raise exception 'Nama murid wajib diisi.';
  end if;

  if length(trim(p_full_name)) > 150 then
    raise exception 'Nama murid maksimal 150 karakter.';
  end if;

  insert into public.students (
    full_name, gender, education_level, school_name,
    guardian_name, guardian_phone, address, status
  ) values (
    trim(p_full_name),
    nullif(trim(coalesce(p_gender, '')), ''),
    nullif(trim(coalesce(p_education_level, '')), ''),
    nullif(trim(coalesce(p_school_name, '')), ''),
    nullif(trim(coalesce(p_guardian_name, '')), ''),
    nullif(trim(coalesce(p_guardian_phone, '')), ''),
    nullif(trim(coalesce(p_address, '')), ''),
    'active'
  )
  returning id into v_student_id;

  insert into public.tutor_students (tutor_id, student_id)
  values (v_tutor_id, v_student_id);

  return v_student_id;
end;
$$;

revoke all on function public.bimbelfun_tutor_create_student(text,text,text,text,text,text,text) from public;
revoke all on function public.bimbelfun_tutor_create_student(text,text,text,text,text,text,text) from anon;
grant execute on function public.bimbelfun_tutor_create_student(text,text,text,text,text,text,text) to authenticated;
