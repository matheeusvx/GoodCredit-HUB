import { collectionReceipt } from "./collection";
import { describe, expect, it } from "vitest";
import { calculateRegistrationDashboard, calculateRegistrationFinancialMetrics } from "./calculations";
import type { RegistrationFinancialCase, RegistrationFinancialTransaction } from "../../../types/registrationFinancial";

function financialCase(patch: Partial<RegistrationFinancialCase> = {}): RegistrationFinancialCase {
  return { id: "case-1", ownerId: "user-1", clientName: "Cliente Exemplo", processReference: "PROC-1", registryOffice: "1º Cartório", city: "São Paulo", controlNumber:null,signingDate:null,referralSource:"",bankBranch:"",iqStatus:null,paymentStatus:null,collectionStatus:null,itbiAmountCents:0,itbiPaymentStatus:null,protocolReference:"",registryCostsCents:0,registryCostsPaymentStatus:null,operationalStatus:"",operationalStatusUpdatedAt:null,bankDeliveryDate:null,sellerPaymentStatus:null,sellerPaymentDate:null, operationMode: "FULL_PAYMENT_TO_GOODCREDIT", advisoryFeeExpectedCents: 200_000, estimatedItbiCents: 0, estimatedRegistryCents: 0, estimatedOtherCostsCents: 0, notes: "", financialFinalizedAt: null, openedAt: "2026-07-31", archivedAt: null, createdAt: "2026-07-31T12:00:00Z", updatedAt: "2026-07-31T12:00:00Z", ...patch };
}

function transaction(type: RegistrationFinancialTransaction["transactionType"], amountCents: number, patch: Partial<RegistrationFinancialTransaction> = {}): RegistrationFinancialTransaction {
  return { id: crypto.randomUUID(), caseId: "case-1", ownerId: "user-1", transactionType: type, category: "", transactionDate: "2026-07-31", amountCents, advisoryAllocationCents: 0, costAllocationCents: 0, customerInterestCents: 0, customerTotalPaidCents: amountCents, adjustmentDirection: null, paymentMethod: "", installments: null, installmentAmountCents: null, cardBrand: "", beneficiary: "", referenceNumber: "", description: "", notes: "", createdAt: "2026-07-31T12:00:00Z", updatedAt: "2026-07-31T12:00:00Z", ...patch };
}

describe("cálculos do Balancete Cartorial", () => {
  it("separa o preço fechado do caixa até o reembolso, sem somar a assessoria em dobro", () => {
    const item = financialCase({
      agreedTotalCents: 1_164_000, payerName: "Caixa", paymentStatus: "NO_PAYMENT",
      itbiAmountCents: 271_875, registryCostsCents: 232_208,
      itbiPaymentStatus: "DUE_BY_GOODCREDIT", registryCostsPaymentStatus: "DUE_BY_GOODCREDIT"
    });
    const planned = calculateRegistrationFinancialMetrics(item, []);
    expect(planned).toMatchObject({ plannedExpensesCents: 504_083, projectedProfitCents: 659_917,
      cashResultCents: 0, outstandingTotalCents: 1_164_000 });
    expect(collectionReceipt(item, planned)).toBeNull();
    const expenses = [
      transaction("EXPENSE", 271_875, { category: "ITBI" }),
      transaction("EXPENSE", 232_208, { category: "Custas cartorárias" })
    ];
    const paid = calculateRegistrationFinancialMetrics(item, expenses);
    expect(paid).toMatchObject({ plannedExpensesCents: 0, projectedProfitCents: 659_917,
      cashResultCents: -504_083, outstandingTotalCents: 1_164_000 });
    const confirmed = financialCase({ ...item, collectionStatus: "ALREADY_PAID", paymentStatus: "FULL_PAYMENT",
      itbiPaymentStatus: "PAID_BY_GOODCREDIT", registryCostsPaymentStatus: "PAID_BY_GOODCREDIT" });
    const receipt = collectionReceipt(confirmed, paid);
    expect(receipt).toMatchObject({ advisory: 200_000, costs: 964_000 });
    const result = calculateRegistrationFinancialMetrics({...confirmed, financialFinalizedAt: "2026-12-17"}, expenses, receipt);
    expect(result).toMatchObject({ cashResultCents: 659_917, projectedProfitCents: 659_917,
      outstandingTotalCents: 0, status: "CONCILIATED" });
    expect(collectionReceipt(confirmed, result)).toBeNull();
  });

  it("exclui pagamentos diretos e permite prejuízo", () => {
    const item = financialCase({ agreedTotalCents: 10000, itbiPaymentStatus: "PAID_BY_CLIENT",
      itbiAmountCents: 30000, registryCostsCents: 12000, registryCostsPaymentStatus: "DUE_BY_GOODCREDIT" });
    const result = calculateRegistrationFinancialMetrics(item, [transaction("DIRECT_CUSTOMER_PAYMENT", 30000)]);
    expect(result.projectedProfitCents).toBe(-2000);
    expect(result.cashResultCents).toBe(0);
  });

  it("mostra a prévia de Já Pago e desconta entradas já lançadas", () => {
    const item = financialCase({ collectionStatus: "ALREADY_PAID", paymentStatus: "NO_PAYMENT" });
    const posted = calculateRegistrationFinancialMetrics(item, []);
    const receipt = collectionReceipt(item, posted);
    expect(receipt).toMatchObject({ advisory: 200000, costs: 0 });
    const preview = calculateRegistrationFinancialMetrics(item, [], receipt);
    expect(preview).toMatchObject({ advisoryReceivedCents: 200000, advisoryPendingCents: 0, customerTotalPaidCents: 200000, status: "ADVISORY_RECEIVED" });
    expect(collectionReceipt(item, preview)).toBeNull();
    expect(collectionReceipt({ ...item, collectionStatus: "TO_CHARGE" }, posted)).toBeNull();
  });

  it("completa apenas a diferença do pagamento total, sem incluir ITBI pago diretamente", () => {
    const item = financialCase({ collectionStatus: "ALREADY_PAID", paymentStatus: "FULL_PAYMENT",
      itbiPaymentStatus: "PAID_BY_CLIENT", itbiAmountCents: 90000, registryCostsCents: 40000 });
    const posted = calculateRegistrationFinancialMetrics(item, [
      transaction("INCOME", 60000, { advisoryAllocationCents: 50000, costAllocationCents: 10000 })
    ]);
    expect(collectionReceipt(item, posted)).toMatchObject({ advisory: 150000, costs: 30000 });
    expect(collectionReceipt({ ...item, operationMode: "ADVISORY_ONLY" }, posted)?.costs).toBe(0);
  });

  it("separa assessoria e recursos para custas em centavos", () => {
    const metrics = calculateRegistrationFinancialMetrics(financialCase(), [transaction("INCOME", 500_000, { advisoryAllocationCents: 200_000, costAllocationCents: 300_000 })]);
    expect(metrics.advisoryReceivedCents).toBe(200_000);
    expect(metrics.costFundsReceivedCents).toBe(300_000);
    expect(metrics.availableBalanceCents).toBe(300_000);
    expect(metrics.status).toBe("FUNDS_AVAILABLE");
  });

  it("calcula complemento sem produzir saldo disponível negativo", () => {
    const metrics = calculateRegistrationFinancialMetrics(financialCase(), [
      transaction("INCOME", 300_000, { advisoryAllocationCents: 200_000, costAllocationCents: 100_000 }),
      transaction("EXPENSE", 135_000)
    ]);
    expect(metrics.costBalanceCents).toBe(-35_000);
    expect(metrics.complementRequiredCents).toBe(35_000);
    expect(metrics.availableBalanceCents).toBe(0);
    expect(metrics.status).toBe("COMPLEMENT_REQUIRED");
  });

  it("não mistura juros do cartão nem pagamento direto com o caixa da GoodCredit", () => {
    const metrics = calculateRegistrationFinancialMetrics(financialCase(), [
      transaction("INCOME", 300_000, { advisoryAllocationCents: 200_000, costAllocationCents: 100_000, customerInterestCents: 18_000, customerTotalPaidCents: 318_000 }),
      transaction("DIRECT_CUSTOMER_PAYMENT", 75_000)
    ]);
    expect(metrics.costBalanceCents).toBe(100_000);
    expect(metrics.customerInterestCents).toBe(18_000);
    expect(metrics.directCustomerPaymentsCents).toBe(75_000);
  });

  it("indica valor a devolver ao finalizar com saldo positivo", () => {
    const item = financialCase({ financialFinalizedAt: "2026-07-31T15:00:00Z" });
    const metrics = calculateRegistrationFinancialMetrics(item, [transaction("INCOME", 250_000, { advisoryAllocationCents: 200_000, costAllocationCents: 50_000 })]);
    expect(metrics.status).toBe("VALUE_TO_REFUND");
    expect(metrics.availableBalanceCents).toBe(50_000);
  });

  it("conclui o modo somente assessoria sem alocar custas", () => {
    const item = financialCase({ operationMode: "ADVISORY_ONLY", financialFinalizedAt: "2026-07-31T15:00:00Z" });
    const metrics = calculateRegistrationFinancialMetrics(item, [transaction("INCOME", 200_000, { advisoryAllocationCents: 200_000 })]);
    expect(metrics.costBalanceCents).toBe(0);
    expect(metrics.status).toBe("COMPLETED");
  });

  it("soma os indicadores do painel apenas com processos ativos", () => {
    const active = financialCase();
    const archived = financialCase({ id: "case-2", archivedAt: "2026-07-31T16:00:00Z" });
    const dashboard = calculateRegistrationDashboard([
      { financialCase: active, metrics: calculateRegistrationFinancialMetrics(active, []) },
      { financialCase: archived, metrics: calculateRegistrationFinancialMetrics(archived, []) }
    ]);
    expect(dashboard.activeCases).toBe(1);
    expect(dashboard.pendingAdvisoryCents).toBe(200_000);
  });
});
