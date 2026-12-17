-- Only administrators manage membership. No automatic enrollment on signup.
create table public.registration_financial_members (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.registration_financial_members enable row level security;
revoke all on public.registration_financial_members from public, anon, authenticated;
grant select on public.registration_financial_members to authenticated;
create policy "Read own membership" on public.registration_financial_members
  for select to authenticated using (user_id = (select auth.uid()));

-- Replace the old per-owner policies. No direct deletes, even for members.
revoke delete on public.registration_financial_cases, public.registration_financial_transactions from authenticated;
drop policy "Owners read registration financial cases" on public.registration_financial_cases;
drop policy "Owners create registration financial cases" on public.registration_financial_cases;
drop policy "Owners update registration financial cases" on public.registration_financial_cases;
create policy "Members read cases" on public.registration_financial_cases
  for select to authenticated using (exists (select 1 from public.registration_financial_members where user_id = (select auth.uid())));
create policy "Members create cases" on public.registration_financial_cases
  for insert to authenticated with check (owner_id = (select auth.uid()) and exists (select 1 from public.registration_financial_members where user_id = (select auth.uid())));
create policy "Members update cases" on public.registration_financial_cases
  for update to authenticated using (exists (select 1 from public.registration_financial_members where user_id = (select auth.uid()))) with check (exists (select 1 from public.registration_financial_members where user_id = (select auth.uid())));

drop policy "Owners read registration financial transactions" on public.registration_financial_transactions;
drop policy "Owners create registration financial transactions" on public.registration_financial_transactions;
drop policy "Owners update registration financial transactions" on public.registration_financial_transactions;
create policy "Members read transactions" on public.registration_financial_transactions
  for select to authenticated using (exists (select 1 from public.registration_financial_members where user_id = (select auth.uid())));
create policy "Members create transactions" on public.registration_financial_transactions
  for insert to authenticated with check (owner_id = (select auth.uid()) and exists (select 1 from public.registration_financial_members where user_id = (select auth.uid())));
create policy "Members update transactions" on public.registration_financial_transactions
  for update to authenticated using (exists (select 1 from public.registration_financial_members where user_id = (select auth.uid()))) with check (exists (select 1 from public.registration_financial_members where user_id = (select auth.uid())));

-- Keep existing references and use a single counter for new cases.
create or replace function public.assign_registration_financial_control_number()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.owner_id := auth.uid();
  perform pg_advisory_xact_lock(hashtext('registration_financial_cases'));
  select coalesce(max(control_number), 0) + 1 into new.control_number from public.registration_financial_cases;
  return new;
end;
$$;

create function public.protect_registration_case_author()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if new.owner_id is distinct from old.owner_id or new.id is distinct from old.id
     or new.control_number is distinct from old.control_number then
    raise exception 'Case identity cannot be changed';
  end if;
  return new;
end;
$$;
create trigger protect_registration_case_author before update on public.registration_financial_cases
for each row execute function public.protect_registration_case_author();

create or replace function public.touch_registration_financial_case()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  update public.registration_financial_cases set updated_at = now() where id = new.case_id;
  return new;
end;
$$;

create or replace function public.validate_registration_financial_transaction()
returns trigger language plpgsql set search_path = public as $$
declare
  v_case public.registration_financial_cases%rowtype;
begin
  select * into v_case from public.registration_financial_cases where id = new.case_id for update;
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
  if tg_op = 'INSERT' then
    new.owner_id := auth.uid();
  elsif new.owner_id is distinct from old.owner_id or new.case_id is distinct from old.case_id or new.id is distinct from old.id then
    raise exception 'Transaction identity cannot be changed';
  end if;
  return new;
end;
$$;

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

  perform 1 from public.registration_financial_cases where id = p_case_id for update;
  if not found then raise exception 'Financial case unavailable'; end if;
  select id into v_existing
    from public.registration_financial_transactions
    where case_id = p_case_id and reference_number = v_reference and voided_at is null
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
    where id = v_existing;
  end if;

  if p_target = 'ITBI' then
    update public.registration_financial_cases
      set itbi_amount_cents = p_amount_cents,
          itbi_payment_status = case when p_payer = 'GOODCREDIT' then 'PAID_BY_GOODCREDIT' else 'PAID_BY_CLIENT' end
      where id = p_case_id;
  else
    update public.registration_financial_cases
      set registry_costs_cents = p_amount_cents,
          registry_costs_payment_status = case when p_payer = 'GOODCREDIT' then 'PAID_BY_GOODCREDIT' else 'PAID_BY_CLIENT' end
      where id = p_case_id;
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
    where id = p_transaction_id and voided_at is null for update;
  if v_tx.id is null then raise exception 'Transaction unavailable'; end if;

  update public.registration_financial_transactions
    set voided_at = now(), void_reason = trim(p_reason)
    where id = v_tx.id;

  if v_tx.reference_number = 'AUTO:ITBI' then
    update public.registration_financial_cases set itbi_payment_status = 'PENDING'
      where id = v_tx.case_id;
  elsif v_tx.reference_number = 'AUTO:REGISTRY_FEES' then
    update public.registration_financial_cases set registry_costs_payment_status = 'PENDING'
      where id = v_tx.case_id;
  end if;
end;
$$;

revoke all on function public.register_registration_operational_payment(uuid, text, text, bigint, date, text, text, text) from public, anon;
revoke all on function public.void_registration_transaction(uuid, text) from public, anon;
grant execute on function public.register_registration_operational_payment(uuid, text, text, bigint, date, text, text, text) to authenticated;
grant execute on function public.void_registration_transaction(uuid, text) to authenticated;

-- Only the owner may remove the exact version reviewed in the confirmation dialog.
-- The existing case_id FK cascades to all transactions, including voided entries.
create or replace function public.delete_registration_financial_case(
  p_case_id uuid, p_expected_updated_at timestamptz
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.registration_financial_cases
    where id = p_case_id and owner_id = auth.uid()
      and exists (select 1 from public.registration_financial_members where user_id = auth.uid())
      and updated_at = p_expected_updated_at;
  return found;
end;
$$;

revoke all on function public.delete_registration_financial_case(uuid, timestamptz) from public, anon;
grant execute on function public.delete_registration_financial_case(uuid, timestamptz) to authenticated;
