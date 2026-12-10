-- Global switch for the automatic Indonesian national/religious-day banner calendar.
create table if not exists public.site_banner_settings (
  id boolean primary key default true check (id = true),
  national_calendar_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);
insert into public.site_banner_settings (id, national_calendar_enabled)
values (true, true)
on conflict (id) do nothing;
alter table public.site_banner_settings enable row level security;
drop policy if exists "public read site banner settings" on public.site_banner_settings;
create policy "public read site banner settings" on public.site_banner_settings
for select to anon, authenticated using (true);
drop policy if exists "admin manage site banner settings" on public.site_banner_settings;
create policy "admin manage site banner settings" on public.site_banner_settings
for all to authenticated
using (public.bimbelfun_is_admin())
with check (public.bimbelfun_is_admin());
grant select on public.site_banner_settings to anon, authenticated;
grant insert, update, delete on public.site_banner_settings to authenticated;
