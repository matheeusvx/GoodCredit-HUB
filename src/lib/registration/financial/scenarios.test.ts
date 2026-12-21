import { DEFAULT_PROCESS_FILTERS, filterProcesses, type ProcessFilters } from "./processFilters";
import { describe, expect, it } from "vitest";
import { calculateRegistrationFinancialMetrics } from "./calculations";
import { suggestReceipt } from "./collection";
import { deriveCollectionStatus } from "./collectionStatus";
import { buildRegistrationFinancialCsv } from "./csv";
import { calculateCashFlowReport, calculateOperationalDashboard } from "./operationalReport";
import type {
  RegistrationFinancialCase,
  RegistrationFinancialReportFilters,
  RegistrationFinancialTransaction
} from "../../../types/registrationFinancial";

/**
 * End-to-end flows over the pure functions: after each step the case screen, the list,
 * the dashboard, the report and the CSV must tell the same story.
 */
function newCase(patch: Partial<RegistrationFinancialCase> = {}): RegistrationFinancialCase {
  return { id: "c1", ownerId: "u1", clientName: "Maria Silva", processReference: "P-1", registryOffice: "1º RI", city: "São Paulo", controlNumber: 7, signingDate: null, referralSource: "", bankBranch: "", iqStatus: null, paymentStatus: null, collectionStatus: null, itbiAmountCents: 0, itbiPaymentStatus: "PENDING", protocolReference: "", registryCostsCents: 0, registryCostsPaymentStatus: "PENDING", operationalStatus: "", operationalStatusUpdatedAt: null, bankDeliveryDate: null, sellerPaymentStatus: "PENDING", sellerPaymentDate: null, operationMode: "FULL_PAYMENT_TO_GOODCREDIT", advisoryFeeExpectedCents: 200_000, estimatedItbiCents: 0, estimatedRegistryCents: 0, estimatedOtherCostsCents: 0, notes: "", financialFinalizedAt: null, openedAt: "2026-12-01", archivedAt: null, createdAt: "", updatedAt: "", ...patch };
}
let seq = 0;
function tx(type: RegistrationFinancialTransaction["transactionType"], amountCents: number, patch: Partial<RegistrationFinancialTransaction> = {}): RegistrationFinancialTransaction {
  seq += 1;
  return { id: `t${seq}`, caseId: "c1", ownerId: "u1", transactionType: type, category: "", transactionDate: "2026-12-10", amountCents, advisoryAllocationCents: 0, costAllocationCents: 0, customerInterestCents: 0, customerTotalPaidCents: amountCents, adjustmentDirection: null, paymentMethod: "Pix", installments: null, installmentAmountCents: null, cardBrand: "", beneficiary: "", referenceNumber: "", description: "", notes: "", createdAt: "", updatedAt: "", ...patch };
}
const december: RegistrationFinancialReportFilters = { startDate: "2026-12-01", endDate: "2026-12-31", clientSearch: "", processSearch: "", operationMode: "ALL", registryOffice: "", iqStatus: "ALL", paymentStatus: "ALL", collectionStatus: "ALL", archive: "ACTIVE" };

function snapshot(financialCase: RegistrationFinancialCase, transactions: RegistrationFinancialTransaction[], filters = december) {
  const metrics = calculateRegistrationFinancialMetrics(financialCase, transactions);
  const record = { financialCase, metrics };
  return {
    metrics,
    collection: deriveCollectionStatus(financialCase, metrics),
    dashboard: calculateOperationalDashboard([record]),
    report: calculateCashFlowReport([record], transactions, filters),
    csv: buildRegistrationFinancialCsv([record])
  };
}

describe("cenários completos do balancete", () => {
  it("criar → receber parte → receber o resto: a cobrança vira Pago em todas as telas", () => {
    const item = newCase({ itbiAmountCents: 100_000, itbiPaymentStatus: "DUE_BY_GOODCREDIT" });
    let entries: RegistrationFinancialTransaction[] = [];

    let view = snapshot(item, entries);
    expect(view.collection).toBe("TO_CHARGE");
    expect(view.dashboard.toCharge).toBe(1);
    expect(view.metrics.outstandingTotalCents).toBe(300_000);
    expect(view.csv).toContain('"A cobrar"');

    entries = [tx("INCOME", 200_000, { advisoryAllocationCents: 200_000 })];
    view = snapshot(item, entries);
    expect(view.collection).toBe("PARTIAL");
    expect(view.dashboard.toCharge).toBe(1);
    expect(suggestReceipt(item, view.metrics)).toEqual({ advisory: 0, costs: 100_000 });

    entries = [...entries, tx("INCOME", 100_000, { costAllocationCents: 100_000 })];
    view = snapshot(item, entries);
    expect(view.collection).toBe("PAID");
    expect(view.dashboard.toCharge).toBe(0);
    expect(view.report.netIncomeCents).toBe(300_000);
    expect(view.report.receivableCents).toBe(0);
    expect(view.csv).toContain('"Pago"');
  });

  it("pagar o ITBI pela GoodCredit e depois cancelar: a despesa some e volta a ser pendência", () => {
    const paidItbi = newCase({ itbiAmountCents: 80_000, itbiPaymentStatus: "PAID_BY_GOODCREDIT" });
    const auto = tx("EXPENSE", 80_000, { category: "ITBI", referenceNumber: "AUTO:ITBI" });
    let view = snapshot(paidItbi, [auto]);
    expect(view.report.itbiPaidCents).toBe(80_000);
    expect(view.metrics.plannedExpensesCents).toBe(0);
    expect(view.dashboard.pendingItbiOrRegistry).toBe(0);

    // void_registration_transaction cancels the entry and puts the ITBI back to pending.
    const reverted = { ...paidItbi, itbiPaymentStatus: "PENDING" as const };
    view = snapshot(reverted, [{ ...auto, voidedAt: "2026-12-11T10:00:00Z", voidReason: "valor errado" }]);
    expect(view.report.itbiPaidCents).toBe(0);
    expect(view.metrics.goodCreditExpensesCents).toBe(0);
    expect(view.dashboard.pendingItbiOrRegistry).toBe(1);
  });

  it("arquivar um processo não muda o dinheiro do mês no relatório", () => {
    const item = newCase();
    const entries = [tx("INCOME", 200_000, { advisoryAllocationCents: 200_000 })];
    const before = snapshot(item, entries);
    const after = snapshot({ ...item, archivedAt: "2026-12-20T00:00:00Z" }, entries);
    expect(after.report.netIncomeCents).toBe(before.report.netIncomeCents);
    expect(after.report.monthly).toEqual(before.report.monthly);
    expect(after.report.processes).toHaveLength(0);
    expect(after.dashboard.activeProcesses).toBe(0);
  });

  it("mês sem movimentação continua mostrando o que falta receber", () => {
    const view = snapshot(newCase(), [], { ...december, startDate: "2027-01-01", endDate: "2027-01-31" });
    expect(view.report.monthly).toHaveLength(0);
    expect(view.report.receivableCents).toBe(200_000);
  });

  it("finalizar com sobra de custas aponta o valor a devolver", () => {
    const item = newCase({ registryCostsCents: 50_000, registryCostsPaymentStatus: "PAID_BY_GOODCREDIT", financialFinalizedAt: "2026-12-30T00:00:00Z" });
    const view = snapshot(item, [
      tx("INCOME", 280_000, { advisoryAllocationCents: 200_000, costAllocationCents: 80_000 }),
      tx("EXPENSE", 50_000, { category: "Custas cartorárias", referenceNumber: "AUTO:REGISTRY_FEES" })
    ]);
    expect(view.metrics.status).toBe("VALUE_TO_REFUND");
    expect(view.report.refundableCents).toBe(30_000);
    expect(view.collection).toBe("PAID");
  });

  it("somente assessoria com custas pagas direto pelo cliente: nada de custas a cobrar", () => {
    const item = newCase({ operationMode: "ADVISORY_ONLY", itbiAmountCents: 90_000, itbiPaymentStatus: "PAID_BY_CLIENT" });
    const view = snapshot(item, [
      tx("INCOME", 200_000, { advisoryAllocationCents: 200_000 }),
      tx("DIRECT_CUSTOMER_PAYMENT", 90_000, { category: "ITBI", referenceNumber: "AUTO:ITBI" })
    ]);
    expect(view.metrics.outstandingTotalCents).toBe(0);
    expect(view.collection).toBe("PAID");
    expect(view.report.netIncomeCents).toBe(200_000);
    expect(view.report.directCustomerPaymentsCents).toBe(90_000);
  });

  it("permite marcar Pago e A cobrar sem alterar o caixa", () => {
    const paid = snapshot(newCase({ collectionStatus: "PAID", paymentStatus: "REIMBURSEMENT" }), [],
      { ...december, collectionStatus: "PAID", paymentStatus: "REIMBURSEMENT" });
    expect(paid.dashboard.toCharge).toBe(0);
    expect(paid.report.processes).toHaveLength(1);
    expect(paid.metrics.outstandingTotalCents).toBe(200_000);
    expect(paid.csv).toContain('"Pago"');

    const open = snapshot(newCase({ collectionStatus: "MANUAL_TO_CHARGE", paymentStatus: "REVERSAL" }),
      [tx("INCOME", 200_000, { advisoryAllocationCents: 200_000 })],
      { ...december, collectionStatus: "TO_CHARGE", paymentStatus: "REVERSAL" });
    expect(open.dashboard.toCharge).toBe(1);
    expect(open.report.processes).toHaveLength(1);
    expect(open.metrics.outstandingTotalCents).toBe(0);
  });

  it("mantém as regras de cobrança anteriores", () => {
    const item = newCase();
    expect(snapshot({ ...item, collectionStatus: "CHARGE_SENT" }, []).collection).toBe("CHARGE_SENT");
    expect(snapshot({ ...item, collectionStatus: "DO_NOT_CHARGE" }, []).collection).toBe("DO_NOT_CHARGE");
    expect(snapshot({ ...item, collectionStatus: "DO_NOT_CHARGE" }, []).dashboard.toCharge).toBe(0);
    // The old manual "Já Pago" no longer hides money that was never received.
    expect(snapshot({ ...item, collectionStatus: "ALREADY_PAID" }, []).collection).toBe("TO_CHARGE");
    // "Enviamos cobrança" ends by itself once everything is received.
    expect(snapshot({ ...item, collectionStatus: "CHARGE_SENT" }, [tx("INCOME", 200_000, { advisoryAllocationCents: 200_000 })]).collection).toBe("PAID");
  });

  it("o relatório filtra pela cobrança calculada e acha o processo pelo número", () => {
    const item = newCase();
    const entries = [tx("INCOME", 200_000, { advisoryAllocationCents: 200_000 })];
    expect(snapshot(item, entries, { ...december, collectionStatus: "PAID" }).report.processes).toHaveLength(1);
    expect(snapshot(item, entries, { ...december, collectionStatus: "TO_CHARGE" }).report.processes).toHaveLength(0);
    expect(snapshot(item, entries, { ...december, processSearch: "7" }).report.processes).toHaveLength(1);
  });

  it("processo novo sem valor de ITBI não conta como pendência de ITBI", () => {
    expect(snapshot(newCase(), []).dashboard.pendingItbiOrRegistry).toBe(0);
    expect(snapshot(newCase({ itbiAmountCents: 1000 }), []).dashboard.pendingItbiOrRegistry).toBe(1);
  });
});

describe("filtros da lista de processos", () => {
  const items = [
    newCase({ id: "1", clientName: "Ana", createdAt: "2026-12-18T02:59:00Z", updatedAt: "2026-12-20T20:00:00Z", paymentStatus: "REVERSAL", collectionStatus: "PAID" }),
    newCase({ id: "2", clientName: "Bruno", createdAt: "2026-12-18T03:00:00Z", updatedAt: "2026-12-18T03:00:00Z", operationMode: "ADVISORY_ONLY", advisoryFeeExpectedCents: 300_000 }),
    newCase({ id: "3", clientName: "Carlos", archivedAt: "2026-12-20", createdAt: "2026-12-19T10:00:00Z" })
  ].map(financialCase => ({ financialCase, metrics: calculateRegistrationFinancialMetrics(financialCase, []) }));
  const ids = (patch: Partial<ProcessFilters>) => filterProcesses(items, { ...DEFAULT_PROCESS_FILTERS, ...patch }, new Map()).map(row => row.financialCase.id);

  it("inclui os limites do período pelo horário de São Paulo", () => {
    expect(ids({ start: "2026-12-17", end: "2026-12-17" })).toEqual(["1"]);
    expect(ids({ start: "2026-12-18" })).toEqual(["2"]);
    expect(ids({ end: "2026-12-17" })).toEqual(["1"]);
  });
  it("combina tipo, cobrança, pagamento e busca", () => {
    expect(ids({ search: "ANA", payment: "REVERSAL", collection: "PAID" })).toEqual(["1"]);
    expect(ids({ mode: "ADVISORY_ONLY", payment: "REVERSAL" })).toEqual([]);
    expect(ids({ mode: "ADVISORY_ONLY", collection: "TO_CHARGE" })).toEqual(["2"]);
  });
  it("distingue registro de atualização e mantém a lista original", () => {
    expect(ids({})).toEqual(["2", "1"]);
    expect(ids({ sort: "OLDEST" })).toEqual(["1", "2"]);
    expect(ids({ sort: "UPDATED" })).toEqual(["1", "2"]);
    expect(ids({ sort: "NAME_DESC", showArchived: true })).toEqual(["3", "2", "1"]);
    expect(ids({ sort: "NAME_ASC" })).toEqual(["1", "2"]);
    expect(ids({ sort: "OUTSTANDING" })).toEqual(["2", "1"]);
    expect(items[0].financialCase.id).toBe("1");
  });
});

describe("resultado mensal do atendimento", () => {
  it("considera o caixa de todo o processo, mesmo no relatório de um único mês", () => {
    const item = newCase({ openedAt: "2026-10-20", financialFinalizedAt: "2026-12-12T12:00:00Z" });
    const view = snapshot(item, [
      tx("INCOME", 1_830_000, { transactionDate: "2026-10-21", advisoryAllocationCents: 1_830_000 }),
      tx("EXPENSE", 733_054, { category: "ITBI", transactionDate: "2026-12-10" })
    ]);
    expect(view.metrics).toMatchObject({ serviceMonths: 3, cashResultCents: 1_096_946, monthlyCashCents: 365_649 });
    expect(view.report.processes[0]).toMatchObject({ openedAt: "2026-10-20", serviceMonths: 3, monthlyCashCents: 365_649 });
    expect(view.csv).toContain("20/10/2026");
  });
});
