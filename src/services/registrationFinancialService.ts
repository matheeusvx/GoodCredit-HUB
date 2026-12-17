import { requireSupabase } from "../lib/supabase";
import { calculateRegistrationDashboard, calculateRegistrationFinancialMetrics } from "../lib/registration/financial/calculations";
import type {
  RegistrationFinancialCase,
  RegistrationFinancialCaseDetail,
  RegistrationFinancialCaseInput,
  RegistrationFinancialCaseWithMetrics,
  RegistrationFinancialDashboard,
  RegistrationFinancialListFilters,
  RegistrationFinancialListResult,
  RegistrationFinancialTransaction,
  RegistrationFinancialTransactionInput
} from "../types/registrationFinancial";

type CaseRow = {
  id: string; owner_id: string; client_name: string; process_reference: string | null; registry_office: string | null;
  city: string | null; operation_mode: RegistrationFinancialCase["operationMode"]; advisory_fee_expected_cents: number; agreed_total_cents?: number; payer_name?: string | null;
  estimated_itbi_cents: number; estimated_registry_cents: number; estimated_other_costs_cents: number; notes: string | null;
  control_number?: number | null; signing_date?: string | null; referral_source?: string | null; bank_branch?: string | null;
  iq_status?: RegistrationFinancialCase["iqStatus"]; payment_status?: RegistrationFinancialCase["paymentStatus"]; collection_status?: RegistrationFinancialCase["collectionStatus"];
  itbi_amount_cents?: number; itbi_payment_status?: RegistrationFinancialCase["itbiPaymentStatus"]; protocol_reference?: string | null;
  registry_costs_cents?: number; registry_costs_payment_status?: RegistrationFinancialCase["registryCostsPaymentStatus"];
  operational_status?: string | null; operational_status_updated_at?: string | null; bank_delivery_date?: string | null;
  seller_payment_status?: RegistrationFinancialCase["sellerPaymentStatus"]; seller_payment_date?: string | null;
  financial_finalized_at: string | null; opened_at: string; archived_at: string | null; created_at: string; updated_at: string;
};

type TransactionRow = {
  id: string; case_id: string; owner_id: string; transaction_type: RegistrationFinancialTransaction["transactionType"];
  category: string | null; transaction_date: string; amount_cents: number; advisory_allocation_cents: number; cost_allocation_cents: number;
  customer_interest_cents: number; customer_total_paid_cents: number; adjustment_direction: RegistrationFinancialTransaction["adjustmentDirection"];
  deposit_bank: string | null; payment_method: string | null; installments: number | null; installment_amount_cents: number | null; card_brand: string | null;
  beneficiary: string | null; reference_number: string | null; description: string | null; notes: string | null; created_at: string; updated_at: string;
  voided_at?: string | null; void_reason?: string | null;
};

/** The case changed elsewhere (another tab or person) after this screen loaded it. */
export class RegistrationCaseConflictError extends Error {
  constructor() { super("Este processo foi alterado em outra aba. Recarregue para ver a versão atual."); }
}

function mapCase(row: CaseRow): RegistrationFinancialCase {
  return {
    id: row.id, ownerId: row.owner_id, clientName: row.client_name, processReference: row.process_reference ?? "",
    registryOffice: row.registry_office ?? "", city: row.city ?? "", operationMode: row.operation_mode,
    controlNumber: row.control_number ?? null, signingDate: row.signing_date ?? null, referralSource: row.referral_source ?? "", bankBranch: row.bank_branch ?? "",
    iqStatus: row.iq_status ?? null, paymentStatus: row.payment_status ?? null, collectionStatus: row.collection_status ?? null,
    itbiAmountCents: Number(row.itbi_amount_cents ?? 0), itbiPaymentStatus: row.itbi_payment_status ?? null, protocolReference: row.protocol_reference ?? "",
    registryCostsCents: Number(row.registry_costs_cents ?? 0), registryCostsPaymentStatus: row.registry_costs_payment_status ?? null,
    operationalStatus: row.operational_status ?? "", operationalStatusUpdatedAt: row.operational_status_updated_at ?? null,
    bankDeliveryDate: row.bank_delivery_date ?? null, sellerPaymentStatus: row.seller_payment_status ?? null, sellerPaymentDate: row.seller_payment_date ?? null,
    agreedTotalCents: Number(row.agreed_total_cents ?? 0), payerName: row.payer_name ?? "",
    advisoryFeeExpectedCents: Number(row.advisory_fee_expected_cents), estimatedItbiCents: Number(row.estimated_itbi_cents),
    estimatedRegistryCents: Number(row.estimated_registry_cents), estimatedOtherCostsCents: Number(row.estimated_other_costs_cents), notes: row.notes ?? "",
    financialFinalizedAt: row.financial_finalized_at, openedAt: row.opened_at, archivedAt: row.archived_at, createdAt: row.created_at, updatedAt: row.updated_at
  };
}

function mapTransaction(row: TransactionRow): RegistrationFinancialTransaction {
  return {
    id: row.id, caseId: row.case_id, ownerId: row.owner_id, transactionType: row.transaction_type, category: row.category ?? "",
    transactionDate: row.transaction_date, amountCents: Number(row.amount_cents), advisoryAllocationCents: Number(row.advisory_allocation_cents),
    costAllocationCents: Number(row.cost_allocation_cents), customerInterestCents: Number(row.customer_interest_cents),
    customerTotalPaidCents: Number(row.customer_total_paid_cents), adjustmentDirection: row.adjustment_direction, depositBank: row.deposit_bank ?? "", paymentMethod: row.payment_method ?? "",
    installments: row.installments, installmentAmountCents: row.installment_amount_cents === null ? null : Number(row.installment_amount_cents),
    cardBrand: row.card_brand ?? "", beneficiary: row.beneficiary ?? "", referenceNumber: row.reference_number ?? "", description: row.description ?? "",
    notes: row.notes ?? "", voidedAt: row.voided_at ?? null, voidReason: row.void_reason ?? "", createdAt: row.created_at, updatedAt: row.updated_at
  };
}

async function getAuthenticatedUserId(): Promise<string> {
  const client = requireSupabase();
  const { data: { user }, error } = await client.auth.getUser();
  if (error || !user) throw new Error("Sua sessão expirou. Entre novamente para continuar.");
  return user.id;
}

function casePayload(input: RegistrationFinancialCaseInput) {
  return {
    client_name: input.clientName.trim(), process_reference: input.processReference.trim() || null, registry_office: input.registryOffice.trim() || null,
    agreed_total_cents: input.agreedTotalCents ?? 0, payer_name: input.payerName?.trim() || null,
    city: input.city.trim() || null, operation_mode: input.operationMode, advisory_fee_expected_cents: input.advisoryFeeExpectedCents,
    signing_date: input.signingDate || null, referral_source: input.referralSource.trim() || null, bank_branch: input.bankBranch.trim() || null,
    iq_status: input.iqStatus, payment_status: input.paymentStatus, collection_status: input.collectionStatus,
    itbi_amount_cents: input.itbiAmountCents, itbi_payment_status: input.itbiPaymentStatus, protocol_reference: input.protocolReference.trim() || null,
    registry_costs_cents: input.registryCostsCents, registry_costs_payment_status: input.registryCostsPaymentStatus,
    operational_status: input.operationalStatus.trim(), bank_delivery_date: input.bankDeliveryDate || null,
    seller_payment_status: input.sellerPaymentStatus, seller_payment_date: input.sellerPaymentDate || null,
    estimated_itbi_cents: input.estimatedItbiCents, estimated_registry_cents: input.estimatedRegistryCents,
    estimated_other_costs_cents: input.estimatedOtherCostsCents, notes: input.notes.trim() || null, opened_at: input.openedAt
  };
}

function transactionPayload(input: RegistrationFinancialTransactionInput) {
  return {
    transaction_type: input.transactionType, category: input.category.trim() || null, transaction_date: input.transactionDate,
    amount_cents: input.amountCents, advisory_allocation_cents: input.advisoryAllocationCents, cost_allocation_cents: input.costAllocationCents,
    customer_interest_cents: input.customerInterestCents, customer_total_paid_cents: input.customerTotalPaidCents,
    deposit_bank: input.transactionType === "INCOME" && input.advisoryAllocationCents > 0 ? input.depositBank?.trim() || null : null,
    adjustment_direction: input.adjustmentDirection, payment_method: input.paymentMethod.trim() || null, installments: input.installments,
    installment_amount_cents: input.installmentAmountCents, card_brand: input.cardBrand.trim() || null, beneficiary: input.beneficiary.trim() || null,
    reference_number: input.referenceNumber.trim() || null, description: input.description.trim() || null, notes: input.notes.trim() || null
  };
}

async function transactionsForCases(caseIds: string[]): Promise<Map<string, RegistrationFinancialTransaction[]>> {
  const grouped = new Map<string, RegistrationFinancialTransaction[]>();
  if (caseIds.length === 0) return grouped;
  const client = requireSupabase();
  const { data, error } = await client.from("registration_financial_transactions").select("*").in("case_id", caseIds).order("transaction_date", { ascending: false });
  if (error) throw new Error("Não foi possível carregar os lançamentos financeiros.");
  for (const row of (data ?? []) as TransactionRow[]) {
    const item = mapTransaction(row);
    grouped.set(item.caseId, [...(grouped.get(item.caseId) ?? []), item]);
  }
  return grouped;
}

export async function listMyFinancialCases(filters: RegistrationFinancialListFilters): Promise<RegistrationFinancialListResult> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const from = (filters.page - 1) * filters.pageSize;
  let query = client.from("registration_financial_cases").select("*", { count: "exact" }).eq("owner_id", ownerId);
  if (filters.archive === "ACTIVE") query = query.is("archived_at", null);
  if (filters.archive === "ARCHIVED") query = query.not("archived_at", "is", null);
  if (filters.operationMode !== "ALL") query = query.eq("operation_mode", filters.operationMode);
  const search = filters.search.replace(/[%_(),]/g, " ").replace(/\s+/g, " ").trim();
  if (search) query = query.or(`client_name.ilike.%${search}%,process_reference.ilike.%${search}%,registry_office.ilike.%${search}%,city.ilike.%${search}%`);
  if (filters.sort === "UPDATED_ASC") query = query.order("updated_at", { ascending: true });
  else if (filters.sort === "CLIENT_ASC") query = query.order("client_name", { ascending: true });
  else if (filters.sort === "OPENED_DESC") query = query.order("opened_at", { ascending: false });
  else query = query.order("updated_at", { ascending: false });
  const paginatedQuery = filters.status === "ALL" ? query.range(from, from + filters.pageSize - 1) : query;
  const { data, count, error } = await paginatedQuery;
  if (error) throw new Error("Não foi possível carregar os balancetes.");
  const cases = ((data ?? []) as CaseRow[]).map(mapCase);
  const grouped = await transactionsForCases(cases.map((item) => item.id));
  const records = cases.map((financialCase) => ({ financialCase, metrics: calculateRegistrationFinancialMetrics(financialCase, grouped.get(financialCase.id) ?? []) }));
  const filtered = filters.status === "ALL" ? records : records.filter((record) => record.metrics.status === filters.status);
  if (filters.status === "ALL") return { records: filtered, total: count ?? 0 };
  return { records: filtered.slice(from, from + filters.pageSize), total: filtered.length };
}

export async function listMyFinancialCasesForExport(filters: RegistrationFinancialListFilters): Promise<RegistrationFinancialCaseWithMetrics[]> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  let query = client.from("registration_financial_cases").select("*").eq("owner_id", ownerId);
  if (filters.archive === "ACTIVE") query = query.is("archived_at", null);
  if (filters.archive === "ARCHIVED") query = query.not("archived_at", "is", null);
  if (filters.operationMode !== "ALL") query = query.eq("operation_mode", filters.operationMode);
  const search = filters.search.replace(/[%_(),]/g, " ").replace(/\s+/g, " ").trim();
  if (search) query = query.or(`client_name.ilike.%${search}%,process_reference.ilike.%${search}%,registry_office.ilike.%${search}%,city.ilike.%${search}%`);
  if (filters.sort === "UPDATED_ASC") query = query.order("updated_at", { ascending: true });
  else if (filters.sort === "CLIENT_ASC") query = query.order("client_name", { ascending: true });
  else if (filters.sort === "OPENED_DESC") query = query.order("opened_at", { ascending: false });
  else query = query.order("updated_at", { ascending: false });
  const { data, error } = await query;
  if (error) throw new Error("Não foi possível preparar a exportação.");
  const cases = ((data ?? []) as CaseRow[]).map(mapCase);
  const grouped = await transactionsForCases(cases.map((item) => item.id));
  const records = cases.map((financialCase) => ({ financialCase, metrics: calculateRegistrationFinancialMetrics(financialCase, grouped.get(financialCase.id) ?? []) }));
  return filters.status === "ALL" ? records : records.filter((record) => record.metrics.status === filters.status);
}

export async function getMyFinancialDashboard(): Promise<RegistrationFinancialDashboard> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { data, error } = await client.from("registration_financial_cases").select("*").eq("owner_id", ownerId).is("archived_at", null);
  if (error) throw new Error("Não foi possível carregar o resumo financeiro.");
  const cases = ((data ?? []) as CaseRow[]).map(mapCase);
  const grouped = await transactionsForCases(cases.map((item) => item.id));
  return calculateRegistrationDashboard(cases.map((financialCase) => ({ financialCase, metrics: calculateRegistrationFinancialMetrics(financialCase, grouped.get(financialCase.id) ?? []) })));
}

export async function getMyFinancialCaseById(id: string): Promise<RegistrationFinancialCaseDetail> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { data, error } = await client.from("registration_financial_cases").select("*").eq("id", id).eq("owner_id", ownerId).maybeSingle();
  if (error || !data) throw new Error("Balancete não encontrado ou indisponível para esta conta.");
  const financialCase = mapCase(data as CaseRow);
  const transactions = await listFinancialTransactions(id);
  return { financialCase, transactions, metrics: calculateRegistrationFinancialMetrics(financialCase, transactions) };
}

export async function createFinancialCase(input: RegistrationFinancialCaseInput): Promise<string> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { data, error } = await client.from("registration_financial_cases").insert({ ...casePayload(input), owner_id: ownerId }).select("id").single();
  if (error || !data) throw new Error("Não foi possível criar o processo.");
  return String(data.id);
}

/**
 * Saves the case only if nobody changed it since `expectedUpdatedAt`.
 * Returns the saved case, whose updatedAt is the version for the next save.
 */
export async function updateFinancialCase(id: string, input: RegistrationFinancialCaseInput, expectedUpdatedAt: string): Promise<RegistrationFinancialCase> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { data, error } = await client.from("registration_financial_cases").update(casePayload(input))
    .eq("id", id).eq("owner_id", ownerId).eq("updated_at", expectedUpdatedAt).select("*").maybeSingle();
  if (error) throw new Error("Não foi possível salvar o processo.");
  if (!data) throw new RegistrationCaseConflictError();
  return mapCase(data as CaseRow);
}

export async function deleteFinancialCase(id: string, expectedUpdatedAt: string): Promise<void> {
  const { data, error } = await requireSupabase().rpc("delete_registration_financial_case", {
    p_case_id: id, p_expected_updated_at: expectedUpdatedAt
  });
  if (error) throw new Error("Não foi possível confirmar a exclusão. Atualize a lista antes de tentar novamente.");
  if (data !== true) throw new Error("O processo foi alterado ou não está mais disponível. Atualize a página e confira os dados.");
}

export type RegistrationOperationalCasePatch = Partial<Pick<RegistrationFinancialCase,
  "iqStatus" | "paymentStatus" | "collectionStatus" | "itbiPaymentStatus" | "registryCostsPaymentStatus" |
  "sellerPaymentStatus" | "operationalStatus" | "signingDate" | "referralSource" | "bankBranch" | "registryOffice" |
  "protocolReference" | "itbiAmountCents" | "registryCostsCents" | "bankDeliveryDate" | "sellerPaymentDate" | "operationMode"
>>;

export async function updateFinancialCaseFields(id: string, patch: RegistrationOperationalCasePatch): Promise<void> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const columnMap: Record<keyof RegistrationOperationalCasePatch, string> = {
    iqStatus: "iq_status", paymentStatus: "payment_status", collectionStatus: "collection_status", itbiPaymentStatus: "itbi_payment_status",
    registryCostsPaymentStatus: "registry_costs_payment_status", sellerPaymentStatus: "seller_payment_status", operationalStatus: "operational_status",
    signingDate: "signing_date", referralSource: "referral_source", bankBranch: "bank_branch", registryOffice: "registry_office",
    protocolReference: "protocol_reference", itbiAmountCents: "itbi_amount_cents", registryCostsCents: "registry_costs_cents",
    bankDeliveryDate: "bank_delivery_date", sellerPaymentDate: "seller_payment_date", operationMode: "operation_mode"
  };
  const payload: Record<string, string | number | null> = {};
  for (const [key, value] of Object.entries(patch) as Array<[keyof RegistrationOperationalCasePatch, RegistrationOperationalCasePatch[keyof RegistrationOperationalCasePatch]]>) {
    payload[columnMap[key]] = value === "" ? null : value ?? null;
  }
  const { error } = await client.from("registration_financial_cases").update(payload).eq("id", id).eq("owner_id", ownerId);
  if (error) throw new Error("Não foi possível salvar a alteração. O valor anterior foi restaurado.");
}

export async function listMyFinancialWorkspaceData(): Promise<{ records: RegistrationFinancialCaseWithMetrics[]; transactions: RegistrationFinancialTransaction[] }> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { data, error } = await client.from("registration_financial_cases").select("*").eq("owner_id", ownerId).order("updated_at", { ascending: false });
  if (error) throw new Error("Não foi possível carregar os processos cartoriais.");
  const cases = ((data ?? []) as CaseRow[]).map(mapCase);
  const grouped = await transactionsForCases(cases.map((item) => item.id));
  const transactions = [...grouped.values()].flat();
  return { records: cases.map((financialCase) => ({ financialCase, metrics: calculateRegistrationFinancialMetrics(financialCase, grouped.get(financialCase.id) ?? []) })), transactions };
}

export async function listRegistrationOperationalSuggestions(): Promise<{ referrals: string[]; bankBranches: string[]; registryOffices: string[] }> {
  const { records } = await listMyFinancialWorkspaceData();
  const unique = (values: string[]) => [...new Set(values.map((value) => value.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  return {
    referrals: unique(records.map(({ financialCase }) => financialCase.referralSource)),
    bankBranches: unique(records.map(({ financialCase }) => financialCase.bankBranch)),
    registryOffices: unique(records.map(({ financialCase }) => financialCase.registryOffice))
  };
}

export async function registerOperationalPayment(params: {
  caseId: string; target: "ITBI" | "REGISTRY_FEES"; payer: "GOODCREDIT" | "CLIENT";
  amountCents: number; date: string; paymentMethod: string; reference: string; notes: string;
}): Promise<void> {
  const client = requireSupabase();
  await getAuthenticatedUserId();
  // One database transaction: the entry, the amount and the status never disagree.
  const { error } = await client.rpc("register_registration_operational_payment", {
    p_case_id: params.caseId, p_target: params.target, p_payer: params.payer, p_amount_cents: params.amountCents,
    p_date: params.date, p_payment_method: params.paymentMethod, p_description: params.reference, p_notes: params.notes
  });
  if (error) throw new Error("Não foi possível registrar o pagamento. Confira se o processo está aberto.");
}

/** Cancels an entry. It stays in the history, struck through, and stops counting. */
export async function voidFinancialTransaction(id: string, reason: string): Promise<void> {
  const client = requireSupabase();
  await getAuthenticatedUserId();
  const { error } = await client.rpc("void_registration_transaction", { p_transaction_id: id, p_reason: reason.trim() });
  if (error) throw new Error("Não foi possível cancelar o lançamento. Confira se o processo está aberto.");
}

async function updateCaseTimestamp(id: string, values: { archived_at?: string | null; financial_finalized_at?: string | null }) {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { error } = await client.from("registration_financial_cases").update(values).eq("id", id).eq("owner_id", ownerId);
  if (error) throw new Error("Não foi possível atualizar o balancete.");
}

export const archiveFinancialCase = (id: string) => updateCaseTimestamp(id, { archived_at: new Date().toISOString() });
export const restoreFinancialCase = (id: string) => updateCaseTimestamp(id, { archived_at: null });
export const finalizeFinancialCase = (id: string) => updateCaseTimestamp(id, { financial_finalized_at: new Date().toISOString() });
export const reopenFinancialCase = (id: string) => updateCaseTimestamp(id, { financial_finalized_at: null });

export async function listFinancialTransactions(caseId: string): Promise<RegistrationFinancialTransaction[]> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { data, error } = await client.from("registration_financial_transactions").select("*").eq("case_id", caseId).eq("owner_id", ownerId).order("transaction_date", { ascending: false }).order("created_at", { ascending: false });
  if (error) throw new Error("Não foi possível carregar os lançamentos financeiros.");
  return ((data ?? []) as TransactionRow[]).map(mapTransaction);
}

export async function createFinancialTransaction(caseId: string, input: RegistrationFinancialTransactionInput): Promise<void> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { error } = await client.from("registration_financial_transactions").insert({ case_id: caseId, owner_id: ownerId, ...transactionPayload(input) });
  if (error) throw new Error("Não foi possível registrar o lançamento. Verifique os valores e o estado do balancete.");
}

export async function updateFinancialTransaction(id: string, input: RegistrationFinancialTransactionInput): Promise<void> {
  const client = requireSupabase();
  const ownerId = await getAuthenticatedUserId();
  const { error } = await client.from("registration_financial_transactions").update(transactionPayload(input)).eq("id", id).eq("owner_id", ownerId);
  if (error) throw new Error("Não foi possível atualizar o lançamento.");
}
