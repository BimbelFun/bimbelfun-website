alter table public.attendance_requests
  add column if not exists check_in_time time,
  add column if not exists check_out_time time;

alter table public.attendance_requests
  drop constraint if exists attendance_requests_valid_teaching_times;
alter table public.attendance_requests
  add constraint attendance_requests_valid_teaching_times
  check (
    (check_in_time is null and check_out_time is null)
    or (check_in_time is not null and check_out_time is not null and check_out_time > check_in_time)
  );
