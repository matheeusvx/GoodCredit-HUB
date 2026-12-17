-- Only the owner may remove the exact version reviewed in the confirmation dialog.
-- The existing case_id FK cascades to all transactions, including voided entries.
create or replace function public.delete_registration_financial_case(
  p_case_id uuid, p_expected_updated_at timestamptz
) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.registration_financial_cases
    where id = p_case_id and owner_id = auth.uid()
      and updated_at = p_expected_updated_at;
  return found;
end;
$$;

revoke all on function public.delete_registration_financial_case(uuid, timestamptz) from public, anon;
grant execute on function public.delete_registration_financial_case(uuid, timestamptz) to authenticated;
