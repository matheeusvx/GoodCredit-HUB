alter table public.registration_financial_cases
  add column if not exists agreed_total_cents bigint not null default 0 check (agreed_total_cents >= 0),
  add column if not exists payer_name text;

alter table public.registration_financial_cases drop constraint if exists registration_financial_cases_itbi_payment_status_check;
alter table public.registration_financial_cases add constraint registration_financial_cases_itbi_payment_status_check check (itbi_payment_status is null or itbi_payment_status in ('PENDING','DUE_BY_GOODCREDIT','PAID_BY_GOODCREDIT','PAID_BY_CLIENT','EXEMPT','NOT_APPLICABLE'));
alter table public.registration_financial_cases drop constraint if exists registration_financial_cases_registry_costs_payment_status_check;
alter table public.registration_financial_cases add constraint registration_financial_cases_registry_costs_payment_status_check check (registry_costs_payment_status is null or registry_costs_payment_status in ('PENDING','DUE_BY_GOODCREDIT','PAID_BY_GOODCREDIT','PAID_BY_CLIENT','NOT_APPLICABLE'));
