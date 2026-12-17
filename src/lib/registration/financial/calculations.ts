import type {
  RegistrationFinancialCase,
  RegistrationFinancialMetrics,
  RegistrationFinancialStatus,
  RegistrationFinancialTransaction
} from "../../../types/registrationFinancial";

function sum(transactions: RegistrationFinancialTransaction[], predicate: (item: RegistrationFinancialTransaction) => boolean) {
  return transactions.filter(predicate).reduce((total, item) => total + item.amountCents, 0);
}

export function calculateRegistrationFinancialMetrics(
  financialCase: RegistrationFinancialCase,
  transactions: RegistrationFinancialTransaction[],
  preview?: { advisory: number; costs: number } | null
): RegistrationFinancialMetrics {
  const income = transactions.filter((item) => item.transactionType === "INCOME");
  const advisoryReceivedCents = income.reduce((total, item) => total + item.advisoryAllocationCents, preview?.advisory ?? 0);
  const costFundsReceivedCents = income.reduce((total, item) => total + item.costAllocationCents, preview?.costs ?? 0);
  const goodCreditExpensesCents = sum(transactions, (item) => item.transactionType === "EXPENSE");
  const directCustomerPaymentsCents = sum(transactions, (item) => item.transactionType === "DIRECT_CUSTOMER_PAYMENT");
  const refundsCents = sum(transactions, (item) => item.transactionType === "REFUND");
  const positiveAdjustmentsCents = sum(transactions, (item) => item.transactionType === "ADJUSTMENT" && item.adjustmentDirection === "POSITIVE");
  const negativeAdjustmentsCents = sum(transactions, (item) => item.transactionType === "ADJUSTMENT" && item.adjustmentDirection === "NEGATIVE");
  const customerInterestCents = income.reduce((total, item) => total + item.customerInterestCents, 0);
  const customerTotalPaidCents = income.reduce((total, item) => total + Math.max(item.customerTotalPaidCents, item.amountCents), preview ? preview.advisory + preview.costs : 0);
  const advisoryPendingCents = Math.max(financialCase.advisoryFeeExpectedCents - advisoryReceivedCents, 0);
  const costBalanceCents = costFundsReceivedCents + positiveAdjustmentsCents - goodCreditExpensesCents - refundsCents - negativeAdjustmentsCents;
  const availableBalanceCents = Math.max(costBalanceCents, 0);
  const complementRequiredCents = Math.max(-costBalanceCents, 0);

  const plannedExpense = (status: string | null, amount: number, category: string, reference: string) => {
    if (status !== "DUE_BY_GOODCREDIT" && status !== "PAID_BY_GOODCREDIT") return 0;
    const posted = sum(transactions, item => item.transactionType === "EXPENSE" &&
      (item.referenceNumber === reference || item.category.trim().toLowerCase() === category));
    return status === "PAID_BY_GOODCREDIT" && posted > 0 ? 0 : Math.max(0, amount - posted);
  };
  const plannedExpensesCents =
    plannedExpense(financialCase.itbiPaymentStatus, financialCase.itbiAmountCents, "itbi", "AUTO:ITBI") +
    plannedExpense(financialCase.registryCostsPaymentStatus, financialCase.registryCostsCents, "custas cartorárias", "AUTO:REGISTRY_FEES");
  const agreed = financialCase.agreedTotalCents ?? 0;
  const received = advisoryReceivedCents + costFundsReceivedCents;
  const netExpenses = goodCreditExpensesCents + refundsCents + negativeAdjustmentsCents - positiveAdjustmentsCents;
  const metricsWithoutStatus = {
    cashResultCents: received - netExpenses,
    plannedExpensesCents,
    projectedProfitCents: agreed || received ? (agreed || received) - netExpenses - plannedExpensesCents : null,
    outstandingTotalCents: agreed ? Math.max(0, agreed - received) : advisoryPendingCents + complementRequiredCents,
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
  if (finalized && metrics.costBalanceCents === 0 && metrics.advisoryPendingCents === 0) return "CONCILIATED";
  if (metrics.complementRequiredCents > 0) return "COMPLEMENT_REQUIRED";
  if (finalized && metrics.availableBalanceCents > 0) return "VALUE_TO_REFUND";
  if (metrics.costFundsReceivedCents === 0 && metrics.advisoryReceivedCents === 0) return "AWAITING_PAYMENT";
  if (metrics.advisoryPendingCents > 0) return "PARTIAL_PAYMENT";
  if (metrics.goodCreditExpensesCents > 0) return "COSTS_IN_PROGRESS";
  if (metrics.availableBalanceCents > 0) return "FUNDS_AVAILABLE";
  return metrics.advisoryReceivedCents > 0 && !metrics.costFundsReceivedCents ? "ADVISORY_RECEIVED" : "COSTS_IN_PROGRESS";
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
