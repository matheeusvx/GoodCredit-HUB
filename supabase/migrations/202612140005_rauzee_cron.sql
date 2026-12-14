-- Execute as postgres. The first deployment deliberately leaves the job paused.
begin;
create extension if not exists pg_cron;
create extension if not exists pg_net;
create table if not exists public.rauzee_cron_tickets (
  ticket_hash text primary key,
  expires_at timestamptz not null
);
alter table public.rauzee_cron_tickets enable row level security;
revoke all on public.rauzee_cron_tickets from public,anon,authenticated,service_role;
grant select,delete on public.rauzee_cron_tickets to service_role;

create or replace function public.rauzee_dispatch(p_preview boolean default false)
returns bigint language plpgsql security invoker set search_path=pg_catalog as $$
declare
  ticket text := 'gc1.' || replace(gen_random_uuid()::text || gen_random_uuid()::text,'-','');
  request_id bigint;
begin
  if not pg_try_advisory_xact_lock(14122026,5) then return null; end if;
  delete from public.rauzee_cron_tickets where expires_at<=now();
  if exists(select 1 from public.rauzee_cron_tickets) then return null; end if;
  insert into public.rauzee_cron_tickets values
    (encode(sha256(convert_to(ticket,'UTF8')),'hex'),now()+interval '90 seconds');
  select net.http_post(
    url:='https://good-credit-hub.vercel.app/api/rauzee/sync' ||
      case when p_preview then '?dryRun=1' else '' end,
    headers:=jsonb_build_object('Authorization','Bearer '||ticket,'Content-Type','application/json'),
    body:='{}'::jsonb,timeout_milliseconds:=65000
  ) into request_id;
  return request_id;
end $$;
revoke execute on function public.rauzee_dispatch(boolean) from public,anon,authenticated,service_role;
do $$
declare job_id bigint;
begin
  if not exists (select 1 from cron.job where jobname='goodcredit-rauzee-5min') then
    job_id := cron.schedule('goodcredit-rauzee-5min','*/5 * * * *','select public.rauzee_dispatch(false)');
    perform cron.alter_job(job_id,active:=false);
  end if;
end $$;
commit;
select jobname,schedule,active from cron.job where jobname='goodcredit-rauzee-5min';
