alter table public.registration_financial_cases
  add column if not exists last_collection_receipt jsonb;

-- The case write and the confirmed receipt must succeed or fail together.
create or replace function public.post_registration_collection()
returns trigger language plpgsql security invoker set search_path = public as $$
declare
  receipt jsonb := new.last_collection_receipt;
  advisory bigint := (receipt->>'advisory')::bigint;
  costs bigint := (receipt->>'costs')::bigint;
  received_fee bigint;
  received_costs bigint;
begin
  if new.collection_status is distinct from 'ALREADY_PAID'
     or new.archived_at is not null or new.financial_finalized_at is not null then
    raise exception 'Processo indisponível para recebimento';
  end if;

  select coalesce(sum(advisory_allocation_cents),0), coalesce(sum(cost_allocation_cents),0)
    into received_fee, received_costs
    from public.registration_financial_transactions
    where case_id = new.id and owner_id = new.owner_id and transaction_type = 'INCOME';

  if received_fee is distinct from (receipt->>'previousAdvisory')::bigint
     or received_costs is distinct from (receipt->>'previousCosts')::bigint then
    raise exception 'Recebimentos alterados. Atualize o processo antes de confirmar.';
  end if;

  insert into public.registration_financial_transactions (
    case_id, owner_id, transaction_type, category, transaction_date,
    amount_cents, advisory_allocation_cents, cost_allocation_cents,
    customer_total_paid_cents, deposit_bank, description
  ) values (
    new.id, new.owner_id, 'INCOME',
    case when costs = 0 then 'Assessoria' when advisory = 0 then 'Recursos para custas' else 'Pagamento total' end,
    (receipt->>'date')::date, advisory + costs, advisory, costs,
    advisory + costs, nullif(trim(receipt->>'bank'), ''), 'Recebimento confirmado na cobrança'
  );
  return new;
end;
$$;

-- Updating updated_at from the transaction trigger must not post another receipt.
drop trigger if exists registration_collection_receipt on public.registration_financial_cases;
create trigger registration_collection_receipt
after insert or update of last_collection_receipt on public.registration_financial_cases
for each row when (new.last_collection_receipt is not null)
execute function public.post_registration_collection();
