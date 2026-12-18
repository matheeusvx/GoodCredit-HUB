import { suggestReceipt } from "./collection";
import { describe, expect, it } from "vitest";
import { calculateRegistrationDashboard, calculateRegistrationFinancialMetrics, canChangeOperationMode } from "./calculations";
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
    const expenses = [
      transaction("EXPENSE", 271_875, { category: "ITBI" }),
      transaction("EXPENSE", 232_208, { category: "Custas cartorárias" })
    ];
    const paid = calculateRegistrationFinancialMetrics(item, expenses);
    expect(paid).toMatchObject({ plannedExpensesCents: 0, projectedProfitCents: 659_917,
      cashResultCents: -504_083, outstandingTotalCents: 1_164_000 });
    const confirmed = financialCase({ ...item, paymentStatus: "FULL_PAYMENT",
      itbiPaymentStatus: "PAID_BY_GOODCREDIT", registryCostsPaymentStatus: "PAID_BY_GOODCREDIT" });
    const receipt = suggestReceipt(confirmed, paid);
    expect(receipt).toEqual({ advisory: 200_000, costs: 964_000 });
    const income = transaction("INCOME", 1_164_000, { advisoryAllocationCents: receipt.advisory, costAllocationCents: receipt.costs });
    const result = calculateRegistrationFinancialMetrics({...confirmed, financialFinalizedAt: "2026-12-17"}, [...expenses, income]);
    expect(result).toMatchObject({ cashResultCents: 659_917, projectedProfitCents: 659_917,
      outstandingTotalCents: 0, status: "CONCILIATED" });
    expect(suggestReceipt(confirmed, result)).toEqual({ advisory: 0, costs: 0 });
  });

  it("exclui pagamentos diretos e permite prejuízo", () => {
    const item = financialCase({ agreedTotalCents: 10000, itbiPaymentStatus: "PAID_BY_CLIENT",
      itbiAmountCents: 30000, registryCostsCents: 12000, registryCostsPaymentStatus: "DUE_BY_GOODCREDIT" });
    const result = calculateRegistrationFinancialMetrics(item, [transaction("DIRECT_CUSTOMER_PAYMENT", 30000)]);
    expect(result.projectedProfitCents).toBe(-2000);
    expect(result.cashResultCents).toBe(0);
  });

  it("sugere o recebimento da assessoria e zera a sugestão depois de lançado", () => {
    const item = financialCase({ paymentStatus: "NO_PAYMENT" });
    const posted = calculateRegistrationFinancialMetrics(item, []);
    const receipt = suggestReceipt(item, posted);
    expect(receipt).toEqual({ advisory: 200000, costs: 0 });
    const after = calculateRegistrationFinancialMetrics(item, [transaction("INCOME", 200000, { advisoryAllocationCents: 200000 })]);
    expect(after).toMatchObject({ advisoryReceivedCents: 200000, advisoryPendingCents: 0, outstandingTotalCents: 0, customerTotalPaidCents: 200000, status: "ADVISORY_RECEIVED" });
    expect(suggestReceipt(item, after)).toEqual({ advisory: 0, costs: 0 });
  });

  it("cobra assessoria e custas que faltam no pagamento total, sem incluir ITBI pago diretamente", () => {
    const item = financialCase({ paymentStatus: "FULL_PAYMENT",
      itbiPaymentStatus: "PAID_BY_CLIENT", itbiAmountCents: 90000, registryCostsCents: 40000 });
    const posted = calculateRegistrationFinancialMetrics(item, [
      transaction("INCOME", 60000, { advisoryAllocationCents: 50000, costAllocationCents: 10000 })
    ]);
    expect(posted.outstandingTotalCents).toBe(180000);
    expect(suggestReceipt(item, posted)).toEqual({ advisory: 150000, costs: 30000 });
    const advisoryOnly = { ...item, operationMode: "ADVISORY_ONLY" as const };
    expect(suggestReceipt(advisoryOnly, calculateRegistrationFinancialMetrics(advisoryOnly, []))).toEqual({ advisory: 200000, costs: 0 });
  });

  it("não considera pago o processo de pagamento total que só recebeu a assessoria", () => {
    const item = financialCase({ itbiAmountCents: 50000, itbiPaymentStatus: "DUE_BY_GOODCREDIT" });
    const metrics = calculateRegistrationFinancialMetrics(item, [transaction("INCOME", 200000, { advisoryAllocationCents: 200000 })]);
    expect(metrics.outstandingTotalCents).toBe(50000);
    expect(metrics.status).toBe("PARTIAL_PAYMENT");
  });

  it("ignora lançamentos cancelados em todos os totais", () => {
    const item = financialCase();
    const metrics = calculateRegistrationFinancialMetrics(item, [
      transaction("INCOME", 200000, { advisoryAllocationCents: 200000, voidedAt: "2026-08-01T00:00:00Z", voidReason: "duplicado" }),
      transaction("EXPENSE", 1000, { voidedAt: "2026-08-01T00:00:00Z", voidReason: "errado" })
    ]);
    expect(metrics).toMatchObject({ advisoryReceivedCents: 0, goodCreditExpensesCents: 0, outstandingTotalCents: 200000, status: "AWAITING_PAYMENT" });
  });

  it("reconhece despesa manual de custas com outro nome como paga", () => {
    const item = financialCase({ registryCostsCents: 30000, registryCostsPaymentStatus: "DUE_BY_GOODCREDIT" });
    const metrics = calculateRegistrationFinancialMetrics(item, [transaction("EXPENSE", 30000, { category: "Custas do cartório" })]);
    expect(metrics.plannedExpensesCents).toBe(0);
  });

  it("só bloqueia Somente assessoria quando já entrou dinheiro para custas", () => {
    const costMoney = transaction("INCOME", 300000, { advisoryAllocationCents: 200000, costAllocationCents: 100000 });
    expect(canChangeOperationMode([costMoney], "ADVISORY_ONLY").allowed).toBe(false);
    expect(canChangeOperationMode([{ ...costMoney, voidedAt: "2026-08-01", voidReason: "erro" }], "ADVISORY_ONLY").allowed).toBe(true);
    expect(canChangeOperationMode([transaction("INCOME", 200000, { advisoryAllocationCents: 200000 })], "ADVISORY_ONLY").allowed).toBe(true);
    expect(canChangeOperationMode([costMoney], "FULL_PAYMENT_TO_GOODCREDIT").allowed).toBe(true);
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

  it("desconta ITBI e cartório da assessoria uma única vez", () => {
    const item = financialCase({ advisoryFeeExpectedCents: 1_830_000, collectionStatus: "DO_NOT_CHARGE",
      itbiAmountCents: 455_878, itbiPaymentStatus: "PAID_BY_GOODCREDIT",
      registryCostsCents: 277_176, registryCostsPaymentStatus: "PAID_BY_GOODCREDIT" });
    const entries = [
      transaction("EXPENSE", 455_878, { referenceNumber: "AUTO:ITBI" }),
      transaction("EXPENSE", 277_176, { referenceNumber: "AUTO:REGISTRY_FEES" })
    ];
    const metrics = calculateRegistrationFinancialMetrics(item, entries);
    expect(metrics).toMatchObject({ outstandingTotalCents: 1_096_946, advisoryPendingCents: 1_096_946,
      projectedProfitCents: 1_096_946, absorbedCostsCents: 733_054, complementRequiredCents: 0,
      cashResultCents: -733_054, status: "AWAITING_PAYMENT" });
    expect(suggestReceipt(item, metrics)).toEqual({ advisory: 1_096_946, costs: 0 });
    const partial = transaction("INCOME", 100_000, { advisoryAllocationCents: 100_000 });
    expect(calculateRegistrationFinancialMetrics(item, [...entries, partial]).outstandingTotalCents).toBe(996_946);
    const funds = transaction("INCOME", 100_000, { costAllocationCents: 100_000 });
    expect(calculateRegistrationFinancialMetrics(item, [...entries, funds]).outstandingTotalCents).toBe(1_196_946);
    expect(calculateRegistrationFinancialMetrics({ ...item, advisoryFeeExpectedCents: 500_000 }, entries))
      .toMatchObject({ outstandingTotalCents: 0, projectedProfitCents: -233_054 });
  });

  it("mantém o ITBI a receber quando o pagamento é por reembolso", () => {
    const base = financialCase({ itbiAmountCents: 150_000, paymentStatus: "REIMBURSEMENT" });
    const advisory = transaction("INCOME", 200_000, { advisoryAllocationCents: 200_000 });
    const pending = calculateRegistrationFinancialMetrics({ ...base, itbiPaymentStatus: "PENDING" }, [advisory]);
    expect(pending.projectedProfitCents).toBe(200_000);
    const due = calculateRegistrationFinancialMetrics({ ...base, itbiPaymentStatus: "DUE_BY_GOODCREDIT" }, [advisory]);
    expect(due.projectedProfitCents).toBe(200_000);
    const itbi = transaction("EXPENSE", 150_000, { category: "ITBI", referenceNumber: "AUTO:ITBI" });
    const paid = calculateRegistrationFinancialMetrics({ ...base, itbiPaymentStatus: "PAID_BY_GOODCREDIT" }, [advisory, itbi]);
    expect(paid).toMatchObject({ projectedProfitCents: 200_000, outstandingTotalCents: 150_000, complementRequiredCents: 150_000 });
    const reimbursed = transaction("INCOME", 150_000, { costAllocationCents: 150_000 });
    const done = calculateRegistrationFinancialMetrics({ ...base, itbiPaymentStatus: "PAID_BY_GOODCREDIT" }, [advisory, itbi, reimbursed]);
    expect(done).toMatchObject({ projectedProfitCents: 200_000, outstandingTotalCents: 0, cashResultCents: 200_000 });
  });

  it("sem preço fechado e sem nada recebido, prevê a assessoria esperada", () => {
    expect(calculateRegistrationFinancialMetrics(financialCase(), []).projectedProfitCents).toBe(200_000);
  });
});
