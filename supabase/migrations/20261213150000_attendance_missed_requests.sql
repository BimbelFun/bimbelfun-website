-- Bimbel Fun: in-site workflow for missed tutor attendance requests.
-- Tutors can submit and read only their own requests. Admins approve/reject and manually create attendance.

create table if not exists public.attendance_requests (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutors(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete restrict,
  schedule_id uuid not null references public.schedules(id) on delete restrict,
  missed_date date not null,
  reason text not null check (length(trim(reason)) > 0),
  status text not null default 'pending'
    check (status in ('pending','approved','rejected','completed')),
  admin_note text,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  completed_at timestamptz,
  attendance_record_id uuid references public.attendance_records(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists attendance_requests_tutor_created_idx
  on public.attendance_requests(tutor_id, created_at desc);
create index if not exists attendance_requests_status_created_idx
  on public.attendance_requests(status, created_at desc);
create unique index if not exists attendance_requests_one_nonrejected_per_session
  on public.attendance_requests(tutor_id, student_id, schedule_id, missed_date)
  where status in ('pending','approved','completed');

alter table public.attendance_requests enable row level security;

drop policy if exists "attendance requests tutor read own" on public.attendance_requests;
create policy "attendance requests tutor read own"
  on public.attendance_requests for select to authenticated
  using (exists (
    select 1 from public.tutors t
    where t.id = attendance_requests.tutor_id
      and t.profile_user_id = auth.uid()
  ));

drop policy if exists "attendance requests tutor insert own" on public.attendance_requests;
create policy "attendance requests tutor insert own"
  on public.attendance_requests for insert to authenticated
  with check (
    status = 'pending'
    and missed_date < (now() at time zone 'Asia/Jakarta')::date
    and exists (
      select 1
      from public.tutors t
      join public.class_tutors ct on ct.tutor_id = t.id and ct.is_active = true
      join public.schedules s on s.class_id = ct.class_id
      where t.id = attendance_requests.tutor_id
        and t.profile_user_id = auth.uid()
        and s.id = attendance_requests.schedule_id
        and s.day_of_week = extract(dow from attendance_requests.missed_date)::integer
    )
    and public.bimbelfun_tutor_student_in_class(student_id, schedule_id)
  );

drop policy if exists "attendance requests admin manage all" on public.attendance_requests;
create policy "attendance requests admin manage all"
  on public.attendance_requests for all to authenticated
  using (public.bimbelfun_is_admin())
  with check (public.bimbelfun_is_admin());

grant select, insert, update on public.attendance_requests to authenticated;

-- Enable Supabase Realtime updates for the tutor's request-status list when available.
do $$
begin
  alter publication supabase_realtime add table public.attendance_requests;
exception
  when duplicate_object then null;
  when undefined_object then null;
end;
$$;
