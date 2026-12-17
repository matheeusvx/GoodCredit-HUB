alter table public.registration_financial_cases
  drop constraint if exists registration_financial_cases_payment_status_check,
  add constraint registration_financial_cases_payment_status_check
    check (payment_status in ('TO_CHARGE','FULL_PAYMENT','FOLLOWED_ACCOUNT','ADVISORY_ONLY','NO_PAYMENT','REIMBURSEMENT','REVERSAL')),
  drop constraint if exists registration_financial_cases_collection_status_check,
  add constraint registration_financial_cases_collection_status_check
    check (collection_status in ('TO_CHARGE','ALREADY_PAID','NOTHING_PAID','DO_NOT_CHARGE','CHARGE_SENT','MANUAL_TO_CHARGE','PAID'));
