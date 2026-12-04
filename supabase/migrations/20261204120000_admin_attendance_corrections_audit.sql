-- Admin Bimbel Fun may correct attendance in closed monthly periods.
-- Corrections are retained in an audit log; existing attendance rows are never deleted by this migration.

create table if not exists public.attendance_correction_logs (
  id uuid primary key default gen_random_uuid(),
  attendance_record_id uuid,
  operation text not null check (operation in ('UPDATE','DELETE')),
  changed_by uuid references auth.users(id) on delete set null,
  old_values jsonb,
  new_values jsonb,
  changed_at timestamptz not null default now()
);

alter table public.attendance_correction_logs enable row level security;
drop policy if exists "admin read attendance correction logs" on public.attendance_correction_logs;
create policy "admin read attendance correction logs"
  on public.attendance_correction_logs for select to authenticated
  using (public.bimbelfun_is_admin());
grant select on public.attendance_correction_logs to authenticated;

create or replace function public.bimbelfun_guard_closed_attendance_month()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_tutor_id uuid;
  v_date date;
begin
  -- Admin corrections are allowed even after monthly closure.
  if public.bimbelfun_is_admin() then
    if TG_OP = 'DELETE' then return old; else return new; end if;
  end if;

  if TG_OP = 'UPDATE' and exists (
    select 1 from public.attendance_monthly_closures c
    where c.tutor_id = old.tutor_id
      and c.period_start = date_trunc('month', old.attendance_date)::date
  ) then
    raise exception 'Rekap presensi bulan ini sudah ditutup. Hubungi Admin untuk koreksi.';
  end if;

  v_tutor_id := case when TG_OP = 'DELETE' then old.tutor_id else new.tutor_id end;
  v_date := case when TG_OP = 'DELETE' then old.attendance_date else new.attendance_date end;
  if exists (
    select 1 from public.attendance_monthly_closures c
    where c.tutor_id = v_tutor_id
      and c.period_start = date_trunc('month', v_date)::date
  ) then
    raise exception 'Rekap presensi bulan ini sudah ditutup. Hubungi Admin untuk koreksi.';
  end if;

  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$fn$;

create or replace function public.bimbelfun_log_attendance_correction()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if public.bimbelfun_is_admin() then
    insert into public.attendance_correction_logs(
      attendance_record_id, operation, changed_by, old_values, new_values
    ) values (
      old.id,
      TG_OP,
      auth.uid(),
      to_jsonb(old),
      case when TG_OP = 'UPDATE' then to_jsonb(new) else null end
    );
  end if;
  if TG_OP = 'DELETE' then return old; else return new; end if;
end;
$fn$;

drop trigger if exists attendance_admin_correction_audit on public.attendance_records;
create trigger attendance_admin_correction_audit
after update or delete on public.attendance_records
for each row execute function public.bimbelfun_log_attendance_correction();
