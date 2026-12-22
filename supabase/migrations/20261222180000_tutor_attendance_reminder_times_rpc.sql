create or replace function public.tutor_complete_approved_attendance_request_times(
  p_request_id uuid,
  p_check_in_time time without time zone,
  p_check_out_time time without time zone
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  updated_count integer;
begin
  if auth.uid() is null then
    raise exception 'Login diperlukan.';
  end if;

  if p_check_in_time is null or p_check_out_time is null or p_check_out_time <= p_check_in_time then
    raise exception 'Jam selesai harus setelah jam masuk.';
  end if;

  update public.attendance_requests ar
     set check_in_time = p_check_in_time,
         check_out_time = p_check_out_time
   where ar.id = p_request_id
     and ar.status = 'approved'
     and (ar.check_in_time is null or ar.check_out_time is null)
     and exists (
       select 1
         from public.tutors t
        where t.id = ar.tutor_id
          and t.profile_user_id = auth.uid()
     );

  get diagnostics updated_count = row_count;
  if updated_count = 0 then
    raise exception 'Pengajuan tidak ditemukan, bukan milik akun Anda, atau tidak lagi menunggu pengisian jam.';
  end if;

  return true;
end;
$$;

revoke all on function public.tutor_complete_approved_attendance_request_times(uuid, time without time zone, time without time zone) from public;
revoke all on function public.tutor_complete_approved_attendance_request_times(uuid, time without time zone, time without time zone) from anon;
grant execute on function public.tutor_complete_approved_attendance_request_times(uuid, time without time zone, time without time zone) to authenticated;
