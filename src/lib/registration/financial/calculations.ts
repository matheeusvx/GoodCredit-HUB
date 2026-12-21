import { serviceMonths, monthlyAverage } from "./serviceMonths";
import type {
  RegistrationFinancialCase,
  RegistrationFinancialMetrics,
  RegistrationFinancialOperationMode,
  RegistrationFinancialStatus,
  RegistrationFinancialTransaction
} from "../../../types/registrationFinancial";
import { activeTransactions, costKind } from "./categories";

function sum(transactions: RegistrationFinancialTransaction[], predicate: (item: RegistrationFinancialTransaction) => boolean) {
  return transactions.filter(predicate).reduce((total, item) => total + item.amountCents, 0);
}

type CostFields = Pick<RegistrationFinancialCase, "operationMode" | "itbiAmountCents" | "itbiPaymentStatus" | "registryCostsCents" | "registryCostsPaymentStatus">;

/** ITBI and registry fees the client must send to GoodCredit, in "full payment" mode. */
export function expectedCostFundsCents(financialCase: CostFields): number {
  if (financialCase.operationMode !== "FULL_PAYMENT_TO_GOODCREDIT") return 0;
  const itbi = ["PAID_BY_CLIENT", "EXEMPT", "NOT_APPLICABLE"].includes(financialCase.itbiPaymentStatus ?? "") ? 0 : financialCase.itbiAmountCents;
  const registry = ["PAID_BY_CLIENT", "NOT_APPLICABLE"].includes(financialCase.registryCostsPaymentStatus ?? "") ? 0 : financialCase.registryCostsCents;
  return itbi + registry;
}

export function calculateRegistrationFinancialMetrics(
  financialCase: RegistrationFinancialCase,
  allTransactions: RegistrationFinancialTransaction[]
): RegistrationFinancialMetrics {
  const transactions = activeTransactions(allTransactions);
  const income = transactions.filter((item) => item.transactionType === "INCOME");
  const advisoryReceivedCents = income.reduce((total, item) => total + item.advisoryAllocationCents, 0);
  const costFundsReceivedCents = income.reduce((total, item) => total + item.costAllocationCents, 0);
  const goodCreditExpensesCents = sum(transactions, (item) => item.transactionType === "EXPENSE");
  const directCustomerPaymentsCents = sum(transactions, (item) => item.transactionType === "DIRECT_CUSTOMER_PAYMENT");
  const refundsCents = sum(transactions, (item) => item.transactionType === "REFUND");
  const positiveAdjustmentsCents = sum(transactions, (item) => item.transactionType === "ADJUSTMENT" && item.adjustmentDirection === "POSITIVE");
  const negativeAdjustmentsCents = sum(transactions, (item) => item.transactionType === "ADJUSTMENT" && item.adjustmentDirection === "NEGATIVE");
  const customerInterestCents = income.reduce((total, item) => total + item.customerInterestCents, 0);
  const customerTotalPaidCents = income.reduce((total, item) => total + Math.max(item.customerTotalPaidCents, item.amountCents), 0);
  const agreed = financialCase.agreedTotalCents ?? 0;
  const postedCostExpensesCents = sum(transactions, (item) => item.transactionType === "EXPENSE" && costKind(item) !== null);
  const netExpenses = goodCreditExpensesCents + refundsCents + negativeAdjustmentsCents - positiveAdjustmentsCents;
  // Only the part paid out of GoodCredit's own funds reduces the advisory fee.
  const absorbedCosts = agreed || financialCase.paymentStatus === "REIMBURSEMENT" ? 0
    : Math.max(0, postedCostExpensesCents - costFundsReceivedCents - positiveAdjustmentsCents);
  const advisoryPendingCents = Math.max(financialCase.advisoryFeeExpectedCents - absorbedCosts - advisoryReceivedCents, 0);
  const costBalanceCents = costFundsReceivedCents - netExpenses;
  const availableBalanceCents = Math.max(costBalanceCents, 0);
  const complementRequiredCents = Math.max(-costBalanceCents - absorbedCosts, 0);

  const plannedExpense = (status: string | null, amount: number, kind: "ITBI" | "REGISTRY_FEES") => {
    if (status !== "DUE_BY_GOODCREDIT" && status !== "PAID_BY_GOODCREDIT") return 0;
    const posted = sum(transactions, (item) => item.transactionType === "EXPENSE" && costKind(item) === kind);
    return status === "PAID_BY_GOODCREDIT" && posted > 0 ? 0 : Math.max(0, amount - posted);
  };
  const plannedExpensesCents =
    plannedExpense(financialCase.itbiPaymentStatus, financialCase.itbiAmountCents, "ITBI") +
    plannedExpense(financialCase.registryCostsPaymentStatus, financialCase.registryCostsCents, "REGISTRY_FEES");
  const received = advisoryReceivedCents + costFundsReceivedCents;
  const expectedCosts = expectedCostFundsCents(financialCase);
  const costFundsDueCents = Math.max(0, expectedCosts - costFundsReceivedCents - absorbedCosts);
  const outstandingTotalCents = agreed ? Math.max(0, agreed - received) : advisoryPendingCents + Math.max(costFundsDueCents, complementRequiredCents);
  const costsStillToPayCents = Math.max(plannedExpensesCents, expectedCosts - postedCostExpensesCents);
  // Forecast from gross revenue so paid costs are deducted only once, even on a loss.
  const forecastRevenueCents = Math.max(financialCase.advisoryFeeExpectedCents, advisoryReceivedCents)
    + costFundsReceivedCents + Math.max(costFundsDueCents, complementRequiredCents);
  const cashResultCents = received - netExpenses;
  const projectedProfitCents = agreed ? agreed - netExpenses - plannedExpensesCents
    : forecastRevenueCents || absorbedCosts ? forecastRevenueCents - netExpenses - costsStillToPayCents : null;
  const months = serviceMonths(financialCase);
  const metricsWithoutStatus = {
    cashResultCents,
    absorbedCostsCents: absorbedCosts,
    plannedExpensesCents,
    projectedProfitCents,
    serviceMonths: months,
    monthlyCashCents: monthlyAverage(cashResultCents, months),
    monthlyProjectedProfitCents: monthlyAverage(projectedProfitCents, months),
    outstandingTotalCents,
    advisoryReceivedCents,
    advisoryPendingCents,
    costFundsReceivedCents,
    goodCreditExpensesCents,
    directCustomerPaymentsCents,
    refundsCents,
    positiveAdjustmentsCents,
    negativeAdjustmentsCents,
    costBalanceCents,
    availableBalanceCents,
    complementRequiredCents,
    customerInterestCents,
    customerTotalPaidCents
  };
  return { ...metricsWithoutStatus, status: deriveRegistrationFinancialStatus(financialCase, metricsWithoutStatus) };
}

function deriveRegistrationFinancialStatus(
  financialCase: RegistrationFinancialCase,
  metrics: Omit<RegistrationFinancialMetrics, "status">
): RegistrationFinancialStatus {
  if (financialCase.archivedAt) return "ARCHIVED";
  const finalized = Boolean(financialCase.financialFinalizedAt);
  // A fixed price includes the margin. Only receipts above that price can be excess.
  if (finalized && financialCase.agreedTotalCents && !metrics.outstandingTotalCents && !metrics.plannedExpensesCents) {
    const netReceived = metrics.advisoryReceivedCents + metrics.costFundsReceivedCents - metrics.refundsCents;
    if (netReceived === financialCase.agreedTotalCents) return "CONCILIATED";
  }
  if (financialCase.operationMode === "ADVISORY_ONLY") {
    if (finalized) return "COMPLETED";
    if (metrics.advisoryReceivedCents === 0) return "ADVISORY_PENDING";
    if (metrics.advisoryPendingCents > 0) return "ADVISORY_PARTIAL";
    const expectedDirectCosts = financialCase.estimatedItbiCents + financialCase.estimatedRegistryCents + financialCase.estimatedOtherCostsCents;
    if (expectedDirectCosts > 0 && metrics.directCustomerPaymentsCents === 0) return "WAITING_DIRECT_PAYMENTS";
    if (metrics.directCustomerPaymentsCents > 0) return "DIRECT_COSTS_REGISTERED";
    return "ADVISORY_RECEIVED";
  }
  if (finalized && metrics.costBalanceCents + metrics.absorbedCostsCents === 0 && metrics.outstandingTotalCents === 0) return "CONCILIATED";
  if (metrics.complementRequiredCents > 0) return "COMPLEMENT_REQUIRED";
  if (finalized && metrics.availableBalanceCents > 0) return "VALUE_TO_REFUND";
  if (metrics.costFundsReceivedCents === 0 && metrics.advisoryReceivedCents === 0) return "AWAITING_PAYMENT";
  if (metrics.advisoryPendingCents > 0 || metrics.outstandingTotalCents > 0) return "PARTIAL_PAYMENT";
  if (metrics.goodCreditExpensesCents > 0) return "COSTS_IN_PROGRESS";
  if (metrics.availableBalanceCents > 0) return "FUNDS_AVAILABLE";
  return metrics.advisoryReceivedCents > 0 && !metrics.costFundsReceivedCents ? "ADVISORY_RECEIVED" : "COSTS_IN_PROGRESS";
}

/**
 * Whether the case can switch to `next` without contradicting its entries.
 * "Advisory only" means GoodCredit never holds cost money, so an entry that did is a blocker.
 */
export function canChangeOperationMode(
  transactions: RegistrationFinancialTransaction[],
  next: RegistrationFinancialOperationMode
): { allowed: boolean; reason: string } {
  if (next !== "ADVISORY_ONLY") return { allowed: true, reason: "" };
  const holdsCostMoney = activeTransactions(transactions).some((item) => item.transactionType === "INCOME" && item.costAllocationCents > 0);
  return holdsCostMoney
    ? { allowed: false, reason: "Este processo já recebeu dinheiro para custas. Cancele essas entradas antes de mudar para Somente assessoria." }
    : { allowed: true, reason: "" };
}

export function calculateRegistrationDashboard(records: Array<{ financialCase: RegistrationFinancialCase; metrics: RegistrationFinancialMetrics }>) {
  const active = records.filter(({ financialCase }) => !financialCase.archivedAt);
  return {
    activeCases: active.length,
    pendingAdvisoryCents: active.reduce((total, record) => total + record.metrics.advisoryPendingCents, 0),
    availableBalanceCents: active.reduce((total, record) => total + record.metrics.availableBalanceCents, 0),
    complementRequiredCents: active.reduce((total, record) => total + record.metrics.complementRequiredCents, 0),
    valueToRefundCents: active.filter((record) => record.metrics.status === "VALUE_TO_REFUND").reduce((total, record) => total + record.metrics.availableBalanceCents, 0)
  };
}
