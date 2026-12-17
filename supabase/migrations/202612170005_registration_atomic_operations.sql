-- Receipts are now recorded by an explicit action, never as a side effect of saving the case.
drop trigger if exists registration_collection_receipt on public.registration_financial_cases;

-- Keep cancelled entries in history without blocking a replacement payment.
drop index if exists public.registration_financial_transactions_auto_payment_uidx;
create unique index registration_financial_transactions_auto_payment_uidx
  on public.registration_financial_transactions (case_id, reference_number)
  where voided_at is null and reference_number in ('AUTO:ITBI', 'AUTO:REGISTRY_FEES');

-- ITBI and registry fee payments: the entry, the amount and the status change together.
create or replace function public.register_registration_operational_payment(
  p_case_id uuid,
  p_target text,
  p_payer text,
  p_amount_cents bigint,
  p_date date,
  p_payment_method text,
  p_description text,
  p_notes text
) returns void language plpgsql security invoker set search_path = public as $$
declare
  v_reference text;
  v_existing uuid;
begin
  if p_target not in ('ITBI', 'REGISTRY_FEES') then raise exception 'Invalid payment target'; end if;
  if p_payer not in ('GOODCREDIT', 'CLIENT') then raise exception 'Invalid payer'; end if;
  if p_amount_cents is null or p_amount_cents <= 0 then raise exception 'Payment amount must be positive'; end if;
  v_reference := case when p_target = 'ITBI' then 'AUTO:ITBI' else 'AUTO:REGISTRY_FEES' end;

  select id into v_existing
    from public.registration_financial_transactions
    where case_id = p_case_id and owner_id = auth.uid() and reference_number = v_reference and voided_at is null
    order by created_at desc
    limit 1;

  if v_existing is null then
    insert into public.registration_financial_transactions (
      case_id, owner_id, transaction_type, category, transaction_date, amount_cents,
      payment_method, reference_number, description, notes
    ) values (
      p_case_id, auth.uid(),
      case when p_payer = 'GOODCREDIT' then 'EXPENSE' else 'DIRECT_CUSTOMER_PAYMENT' end,
      case when p_target = 'ITBI' then 'ITBI' else 'Custas cartorárias' end,
      p_date, p_amount_cents, nullif(trim(p_payment_method), ''), v_reference,
      nullif(trim(p_description), ''), nullif(trim(p_notes), '')
    );
  else
    update public.registration_financial_transactions set
      transaction_type = case when p_payer = 'GOODCREDIT' then 'EXPENSE' else 'DIRECT_CUSTOMER_PAYMENT' end,
      transaction_date = p_date, amount_cents = p_amount_cents,
      payment_method = nullif(trim(p_payment_method), ''),
      description = nullif(trim(p_description), ''), notes = nullif(trim(p_notes), '')
    where id = v_existing and owner_id = auth.uid();
  end if;

  if p_target = 'ITBI' then
    update public.registration_financial_cases
      set itbi_amount_cents = p_amount_cents,
          itbi_payment_status = case when p_payer = 'GOODCREDIT' then 'PAID_BY_GOODCREDIT' else 'PAID_BY_CLIENT' end
      where id = p_case_id and owner_id = auth.uid();
  else
    update public.registration_financial_cases
      set registry_costs_cents = p_amount_cents,
          registry_costs_payment_status = case when p_payer = 'GOODCREDIT' then 'PAID_BY_GOODCREDIT' else 'PAID_BY_CLIENT' end
      where id = p_case_id and owner_id = auth.uid();
  end if;
  if not found then raise exception 'Financial case unavailable'; end if;
end;
$$;

-- Cancelling the automatic ITBI or registry fee entry puts that payment back to pending.
create or replace function public.void_registration_transaction(p_transaction_id uuid, p_reason text)
returns void language plpgsql security invoker set search_path = public as $$
declare
  v_tx public.registration_financial_transactions%rowtype;
begin
  if length(trim(coalesce(p_reason, ''))) = 0 then raise exception 'Cancelled transaction needs a reason'; end if;
  select * into v_tx from public.registration_financial_transactions
    where id = p_transaction_id and owner_id = auth.uid() and voided_at is null;
  if v_tx.id is null then raise exception 'Transaction unavailable'; end if;

  update public.registration_financial_transactions
    set voided_at = now(), void_reason = trim(p_reason)
    where id = v_tx.id and owner_id = auth.uid();

  if v_tx.reference_number = 'AUTO:ITBI' then
    update public.registration_financial_cases set itbi_payment_status = 'PENDING'
      where id = v_tx.case_id and owner_id = auth.uid();
  elsif v_tx.reference_number = 'AUTO:REGISTRY_FEES' then
    update public.registration_financial_cases set registry_costs_payment_status = 'PENDING'
      where id = v_tx.case_id and owner_id = auth.uid();
  end if;
end;
$$;

revoke all on function public.register_registration_operational_payment(uuid, text, text, bigint, date, text, text, text) from public, anon;
revoke all on function public.void_registration_transaction(uuid, text) from public, anon;
grant execute on function public.register_registration_operational_payment(uuid, text, text, bigint, date, text, text, text) to authenticated;
grant execute on function public.void_registration_transaction(uuid, text) to authenticated;
