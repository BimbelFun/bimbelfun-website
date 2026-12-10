-- Smart banners: audience targeting and scheduled start/end timestamps.
-- Existing banners keep their current date range and are converted to Jakarta time.
alter table public.site_banners
  add column if not exists audience text not null default 'all',
  add column if not exists start_at timestamptz,
  add column if not exists end_at timestamptz;

update public.site_banners
set start_at = coalesce(start_at, start_date::timestamp at time zone 'Asia/Jakarta'),
    end_at = coalesce(end_at, (end_date::timestamp + interval '1 day' - interval '1 second') at time zone 'Asia/Jakarta');

alter table public.site_banners
  alter column start_at set not null,
  alter column end_at set not null;

alter table public.site_banners
  drop constraint if exists site_banners_audience_check;
alter table public.site_banners
  add constraint site_banners_audience_check
  check (audience in ('tutor', 'public', 'all'));

alter table public.site_banners
  drop constraint if exists site_banners_valid_schedule;
alter table public.site_banners
  add constraint site_banners_valid_schedule check (end_at > start_at);

drop policy if exists "public read active site banners" on public.site_banners;
drop policy if exists "audience read active site banners" on public.site_banners;

create policy "audience read active site banners"
on public.site_banners
for select
to anon, authenticated
using (
  is_active = true
  and now() between start_at and end_at
  and (
    public.bimbelfun_is_admin()
    or (
      auth.uid() is null
      and audience in ('public', 'all')
    )
    or (
      auth.uid() is not null
      and exists (
        select 1 from public.profiles p
        where p.user_id = auth.uid()
          and lower(coalesce(p.role, '')) = 'tentor'
      )
      and audience in ('tutor', 'all')
    )
    or (
      auth.uid() is not null
      and exists (
        select 1 from public.profiles p
        where p.user_id = auth.uid()
          and lower(coalesce(p.role, '')) not in ('admin', 'tentor')
      )
      and audience in ('public', 'all')
    )
  )
);

grant select on public.site_banners to anon, authenticated;
