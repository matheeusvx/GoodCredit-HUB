alter table public.registration_financial_transactions
  add column if not exists deposit_bank text;
