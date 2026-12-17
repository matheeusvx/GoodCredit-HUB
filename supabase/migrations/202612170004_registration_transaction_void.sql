-- A wrong entry is cancelled, never deleted: it stays in the history and stops counting.
alter table public.registration_financial_transactions
  add column if not exists voided_at timestamptz,
  add column if not exists void_reason text;

create or replace function public.validate_registration_financial_transaction()
returns trigger language plpgsql set search_path = public as $$
declare
  v_case public.registration_financial_cases%rowtype;
begin
  select * into v_case from public.registration_financial_cases where id = new.case_id and owner_id = auth.uid();
  if v_case.id is null then raise exception 'Financial case unavailable'; end if;
  if v_case.archived_at is not null then raise exception 'Archived financial case cannot receive transactions'; end if;
  if v_case.financial_finalized_at is not null then raise exception 'Finalized financial case cannot receive transactions'; end if;
  if tg_op = 'UPDATE' and old.voided_at is not null then raise exception 'Cancelled transaction cannot be changed'; end if;
  if new.voided_at is not null and length(trim(coalesce(new.void_reason, ''))) = 0 then
    raise exception 'Cancelled transaction needs a reason';
  end if;
  if v_case.operation_mode = 'ADVISORY_ONLY' and new.transaction_type = 'INCOME' and new.cost_allocation_cents <> 0 and new.voided_at is null then
    raise exception 'Advisory-only cases cannot allocate income to costs';
  end if;
  new.owner_id = auth.uid();
  return new;
end;
$$;
