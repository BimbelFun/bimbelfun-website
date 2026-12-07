-- Public registration abuse protection. Stores only a one-way IP hash and timestamp.
create table if not exists public.public_registration_rate_limits (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);

create index if not exists public_registration_rate_limits_ip_created_idx
  on public.public_registration_rate_limits (ip_hash, created_at desc);

alter table public.public_registration_rate_limits enable row level security;
revoke all on public.public_registration_rate_limits from anon, authenticated;
grant all on public.public_registration_rate_limits to service_role;

-- Keep the rate-limit table small; the Edge Function also checks only the last hour.
delete from public.public_registration_rate_limits
where created_at < now() - interval '2 days';