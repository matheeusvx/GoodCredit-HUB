import sharedSql from "../../../../supabase/migrations/202612170008_registration_shared_ledger.sql?raw";
import { describe, expect, it } from "vitest";
import migrationSql from "../../../../supabase/migrations/202607310001_create_registration_financial_cases.sql?raw";
import voidSql from "../../../../supabase/migrations/202612170004_registration_transaction_void.sql?raw";
import atomicSql from "../../../../supabase/migrations/202612170005_registration_atomic_operations.sql?raw";
import deleteSql from "../../../../supabase/migrations/202612170006_delete_registration_financial_case.sql?raw";

describe("segurança do Balancete Cartorial", () => {
  it("compartilha processos e lançamentos apenas entre membros autorizados", () => {
    expect(sharedSql).toContain("revoke all on public.registration_financial_members from public, anon, authenticated");
    expect(sharedSql).not.toMatch(/insert into public.registration_financial_members/i);
    for (const table of ["cases", "transactions"]) {
      for (const action of ["read", "create", "update"]) {
        const policy = sharedSql.split('create policy "Members ' + action + ' ' + table + '"')[1].split(";")[0];
        expect(policy).toContain("to authenticated");
        expect(policy).toContain("registration_financial_members where user_id = (select auth.uid())");
      }
    }
    expect(sharedSql).toContain("new.owner_id is distinct from old.owner_id");
    expect(sharedSql).toContain("new.case_id is distinct from old.case_id");
    expect(sharedSql).toContain("where id = p_case_id and owner_id = auth.uid()");
    expect(sharedSql).toContain("and updated_at = p_expected_updated_at");
    expect(sharedSql).not.toMatch(/grant delete/i);
  });
  it("habilita RLS na migração inicial", () => {
    expect(migrationSql).toContain("alter table public.registration_financial_cases enable row level security");
    expect(migrationSql).toContain("owner_id = auth.uid()");
    expect(migrationSql).toContain("revoke all on table public.registration_financial_cases from anon");
  });
  it("verifica a política original antes do compartilhamento", () => {
    expect(migrationSql).toContain("exists (select 1 from public.registration_financial_cases c where c.id = case_id and c.owner_id = auth.uid())");
  });
  it("restringe a exclusão à função que verifica proprietário, processo e versão", () => {
    expect(migrationSql.toLowerCase()).not.toMatch(/for\s+delete/);
    expect(migrationSql).not.toContain("grant delete");
    expect(migrationSql).toContain("references public.registration_financial_cases(id) on delete cascade");
    expect(deleteSql).toContain("where id = p_case_id and owner_id = auth.uid()");
    expect(deleteSql).toContain("and updated_at = p_expected_updated_at");
    expect(deleteSql).toContain("set search_path = ''");
    expect(deleteSql).toContain("from public, anon");
    expect(deleteSql).toContain("to authenticated");
    expect(deleteSql).not.toMatch(/grant delete/i);
  });
  it("bloqueia lançamentos em casos arquivados ou finalizados", () => {
    expect(migrationSql).toContain("Archived financial case cannot receive transactions");
    expect(migrationSql).toContain("Finalized financial case cannot receive transactions");
  });
  it("cancela lançamentos sem apagar, com motivo, e nunca altera um cancelado", () => {
    expect(voidSql).toContain("add column if not exists voided_at timestamptz");
    expect(voidSql).toContain("Archived financial case cannot receive transactions");
    expect(voidSql).toContain("Finalized financial case cannot receive transactions");
    expect(voidSql).toContain("Cancelled transaction cannot be changed");
    expect(voidSql).toContain("Cancelled transaction needs a reason");
    expect(`${voidSql}${atomicSql}`.toLowerCase()).not.toMatch(/delete\s+from|grant delete/);
  });
  it("roda as operações de dinheiro como o próprio usuário, sem acesso anônimo", () => {
    expect(atomicSql).toContain("security invoker");
    expect(atomicSql).not.toContain("security definer");
    expect(atomicSql).toContain("owner_id = auth.uid()");
    expect(atomicSql).toContain("from public, anon");
    expect(atomicSql).toContain("drop trigger if exists registration_collection_receipt");
  });
});
