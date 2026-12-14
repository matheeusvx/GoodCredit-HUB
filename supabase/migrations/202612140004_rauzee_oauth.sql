-- Single encrypted credential for the GoodCredit portfolio. No browser access.
create table public.rauzee_oauth (
  id text primary key check (id='banker'),
  ciphertext text not null,
  revision uuid not null default gen_random_uuid(),
  refreshing_until timestamptz not null default '-infinity'
);
alter table public.rauzee_oauth enable row level security;
revoke all on table public.rauzee_oauth from public, anon, authenticated;
grant select,insert,update on table public.rauzee_oauth to service_role;
