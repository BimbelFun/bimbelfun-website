-- Pending student registration workflow for public applicants and tutor-submitted students.
create table if not exists public.student_registration_requests (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 150),
  gender text,
  education_level text,
  school_name text,
  guardian_name text,
  guardian_phone text,
  address text,
  source text not null check (source in ('public','tutor')),
  submitted_by_tutor_id uuid references public.tutors(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  admin_note text,
  approved_student_id uuid references public.students(id) on delete set null,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  constraint student_registration_source_tutor_check check (
    (source='tutor' and submitted_by_tutor_id is not null) or
    (source='public' and submitted_by_tutor_id is null)
  )
);
create index if not exists student_registration_requests_status_created_idx
  on public.student_registration_requests(status,created_at desc);
create index if not exists student_registration_requests_tutor_idx
  on public.student_registration_requests(submitted_by_tutor_id,created_at desc);
create unique index if not exists student_registration_requests_pending_duplicate_idx
  on public.student_registration_requests(lower(trim(full_name)),regexp_replace(coalesce(guardian_phone,''),'[^0-9]','','g'))
  where status='pending' and nullif(regexp_replace(coalesce(guardian_phone,''),'[^0-9]','','g'),'') is not null;
create unique index if not exists student_registration_requests_pending_name_guardian_idx
  on public.student_registration_requests(lower(trim(full_name)),lower(trim(coalesce(guardian_name,''))))
  where status='pending'
    and nullif(regexp_replace(coalesce(guardian_phone,''),'[^0-9]','','g'),'') is null
    and nullif(trim(coalesce(guardian_name,'')),'') is not null;

alter table public.student_registration_requests enable row level security;
drop policy if exists "admin manage student registration requests" on public.student_registration_requests;
create policy "admin manage student registration requests" on public.student_registration_requests
for all to authenticated using (public.bimbelfun_is_admin()) with check (public.bimbelfun_is_admin());
drop policy if exists "tutor read own student registration requests" on public.student_registration_requests;
create policy "tutor read own student registration requests" on public.student_registration_requests
for select to authenticated using (
  exists(select 1 from public.tutors t where t.id=submitted_by_tutor_id and t.profile_user_id=auth.uid())
);
grant select on public.student_registration_requests to authenticated;
grant insert,update,delete on public.student_registration_requests to authenticated;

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
  v_request_id uuid;
  v_phone text;
begin
  if auth.uid() is null then raise exception 'Silakan login terlebih dahulu.'; end if;
  if not exists(select 1 from public.profiles p where p.user_id=auth.uid() and lower(p.role)='tentor') then
    raise exception 'Hanya akun Tentor yang dapat mengajukan data murid.';
  end if;
  select t.id into v_tutor_id from public.tutors t where t.profile_user_id=auth.uid();
  if v_tutor_id is null then raise exception 'Akun Tentor belum terhubung dengan data Tentor. Hubungi Admin.'; end if;
  if nullif(trim(p_full_name),'') is null or length(trim(p_full_name))>150 then
    raise exception 'Nama murid wajib diisi dan maksimal 150 karakter.';
  end if;
  v_phone:=regexp_replace(coalesce(p_guardian_phone,''),'[^0-9]','','g');
  if exists(select 1 from public.students s
    where lower(trim(s.full_name))=lower(trim(p_full_name))
      and lower(coalesce(s.status,'aktif')) not in ('off','nonaktif','inactive')
      and (
        (nullif(v_phone,'') is not null and regexp_replace(coalesce(s.guardian_phone,''),'[^0-9]','','g')=v_phone)
        or (nullif(v_phone,'') is null and nullif(trim(coalesce(p_guardian_name,'')),'') is not null
          and lower(trim(coalesce(s.guardian_name,'')))=lower(trim(p_guardian_name)))
      )) then
    raise exception 'Murid dengan nama dan nomor wali tersebut sudah terdaftar.';
  end if;
  insert into public.student_registration_requests(
    full_name,gender,education_level,school_name,guardian_name,guardian_phone,address,source,submitted_by_tutor_id
  ) values(
    trim(p_full_name),nullif(trim(coalesce(p_gender,'')),''),nullif(trim(coalesce(p_education_level,'')),''),
    nullif(trim(coalesce(p_school_name,'')),''),nullif(trim(coalesce(p_guardian_name,'')),''),nullif(trim(coalesce(p_guardian_phone,'')),''),
    nullif(trim(coalesce(p_address,'')),''),'tutor',v_tutor_id
  ) returning id into v_request_id;
  return v_request_id;
end;
$$;
revoke all on function public.bimbelfun_tutor_create_student(text,text,text,text,text,text,text) from public,anon;
grant execute on function public.bimbelfun_tutor_create_student(text,text,text,text,text,text,text) to authenticated;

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
begin
  if not public.bimbelfun_is_admin() then raise exception 'Hanya Admin yang dapat memverifikasi pendaftaran.'; end if;
  select * into v_request from public.student_registration_requests where id=p_request_id for update;
  if not found then raise exception 'Pengajuan pendaftaran tidak ditemukan.'; end if;
  if v_request.status<>'pending' then raise exception 'Pengajuan ini sudah diproses.'; end if;
  if p_approve then
    v_phone:=regexp_replace(coalesce(v_request.guardian_phone,''),'[^0-9]','','g');
    if nullif(v_phone,'') is not null and exists(
      select 1 from public.students s
      where lower(trim(s.full_name))=lower(trim(v_request.full_name))
        and lower(coalesce(s.status,'aktif')) not in ('off','nonaktif','inactive')
        and (
          (nullif(v_phone,'') is not null and regexp_replace(coalesce(s.guardian_phone,''),'[^0-9]','','g')=v_phone)
          or (nullif(v_phone,'') is null and nullif(trim(coalesce(v_request.guardian_name,'')),'') is not null
            and lower(trim(coalesce(s.guardian_name,'')))=lower(trim(v_request.guardian_name)))
        )
    ) then raise exception 'Murid dengan nama dan nomor wali tersebut sudah ada di database.'; end if;
    insert into public.students(full_name,gender,education_level,school_name,guardian_name,guardian_phone,address,status)
    values(v_request.full_name,v_request.gender,v_request.education_level,v_request.school_name,v_request.guardian_name,v_request.guardian_phone,v_request.address,'aktif')
    returning id into v_student_id;
    if v_request.source='tutor' and v_request.submitted_by_tutor_id is not null then
      insert into public.tutor_students(tutor_id,student_id)
      values(v_request.submitted_by_tutor_id,v_student_id)
      on conflict do nothing;
    end if;
    update public.student_registration_requests set status='approved',approved_student_id=v_student_id,
      admin_note=nullif(trim(coalesce(p_admin_note,'')),''),reviewed_at=now(),reviewed_by=auth.uid()
    where id=p_request_id;
    return v_student_id;
  end if;
  update public.student_registration_requests set status='rejected',
    admin_note=nullif(trim(coalesce(p_admin_note,'')),''),reviewed_at=now(),reviewed_by=auth.uid()
  where id=p_request_id;
  return null;
end;
$$;
revoke all on function public.bimbelfun_admin_review_student_registration(uuid,boolean,text) from public,anon;
grant execute on function public.bimbelfun_admin_review_student_registration(uuid,boolean,text) to authenticated;

-- Abuse protection for the public form; only a one-way IP hash is retained.
create table if not exists public.public_registration_rate_limits (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists public_registration_rate_limits_ip_created_idx
  on public.public_registration_rate_limits(ip_hash,created_at desc);
alter table public.public_registration_rate_limits enable row level security;
revoke all on public.public_registration_rate_limits from anon,authenticated;
grant all on public.public_registration_rate_limits to service_role;
