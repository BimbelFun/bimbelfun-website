-- Admin-managed announcement banners for public and authenticated dashboards.
create table if not exists public.site_banners (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 120),
  message text not null check (length(trim(message)) between 2 and 500),
  banner_type text not null default 'info' check (banner_type in ('info','celebration','important')),
  start_date date not null default current_date,
  end_date date not null,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint site_banners_valid_dates check (end_date >= start_date)
);

alter table public.site_banners enable row level security;
drop policy if exists "public read active site banners" on public.site_banners;
create policy "public read active site banners" on public.site_banners
for select to anon, authenticated
using (is_active = true and (now() at time zone 'Asia/Jakarta')::date between start_date and end_date);

drop policy if exists "admin manage site banners" on public.site_banners;
create policy "admin manage site banners" on public.site_banners
for all to authenticated
using (public.bimbelfun_is_admin())
with check (public.bimbelfun_is_admin());

grant select on public.site_banners to anon, authenticated;
grant insert, update, delete on public.site_banners to authenticated;
