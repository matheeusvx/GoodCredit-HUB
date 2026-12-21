import type {
  RegistrationCashFlowReport,
  RegistrationCategorySummary,
  RegistrationFinancialCaseWithMetrics,
  RegistrationFinancialReportFilters,
  RegistrationFinancialTransaction,
  RegistrationOperationalDashboard,
  RegistrationProcessSummary
} from "../../../types/registrationFinancial";
import { activeTransactions, costKind } from "./categories";
import { deriveCollectionStatus, needsCollection } from "./collectionStatus";
import { formatCentsBRL } from "./money";

type CostStatus = RegistrationFinancialCaseWithMetrics["financialCase"]["itbiPaymentStatus"];
/** A cost still waiting to be paid: it has a value and nobody paid it yet. */
function costPending(status: CostStatus, amountCents: number): boolean {
  return amountCents > 0 && (!status || status === "PENDING" || status === "DUE_BY_GOODCREDIT");
}

export function calculateOperationalDashboard(
  records: RegistrationFinancialCaseWithMetrics[]
): RegistrationOperationalDashboard {
  const active = records.filter(({ financialCase }) => !financialCase.archivedAt);
  return {
    activeProcesses: active.length,
    toCharge: active.filter(({ financialCase, metrics }) => needsCollection(deriveCollectionStatus(financialCase, metrics))).length,
    receivedByGoodCreditCents: active.reduce((total, item) => total + item.metrics.advisoryReceivedCents + item.metrics.costFundsReceivedCents, 0),
    pendingItbiOrRegistry: active.filter(({ financialCase }) =>
      costPending(financialCase.itbiPaymentStatus, financialCase.itbiAmountCents) ||
      costPending(financialCase.registryCostsPaymentStatus, financialCase.registryCostsCents)
    ).length
  };
}

function matchesArchive(record: RegistrationFinancialCaseWithMetrics, filters: RegistrationFinancialReportFilters): boolean {
  if (filters.archive === "ACTIVE" && record.financialCase.archivedAt) return false;
  if (filters.archive === "ARCHIVED" && !record.financialCase.archivedAt) return false;
  return true;
}

/** Every filter except Ativos/Arquivados: archiving a case must not erase its money from past months. */
function matchesCaseFilters(record: RegistrationFinancialCaseWithMetrics, filters: RegistrationFinancialReportFilters): boolean {
  const item = record.financialCase;
  const has = (value: string, search: string) => value.toLocaleLowerCase("pt-BR").includes(search.trim().toLocaleLowerCase("pt-BR"));
  if (filters.clientSearch.trim() && !has(item.clientName, filters.clientSearch)) return false;
  if (filters.processSearch.trim() && !has(`${item.controlNumber ?? ""} ${item.processReference}`, filters.processSearch)) return false;
  if (filters.operationMode !== "ALL" && item.operationMode !== filters.operationMode) return false;
  if (filters.registryOffice.trim() && !has(item.registryOffice, filters.registryOffice)) return false;
  if (filters.iqStatus !== "ALL" && item.iqStatus !== filters.iqStatus) return false;
  if (filters.paymentStatus !== "ALL" && item.paymentStatus !== filters.paymentStatus) return false;
  if (filters.collectionStatus !== "ALL" && deriveCollectionStatus(item, record.metrics) !== filters.collectionStatus) return false;
  return true;
}

function categoryName(transaction: RegistrationFinancialTransaction): string {
  const value = transaction.category.trim().toLocaleLowerCase("pt-BR");
  if (transaction.transactionType === "REFUND" || value.includes("devol")) return "Devoluções";
  const kind = costKind(transaction);
  if (kind === "ITBI") return "ITBI";
  if (kind === "REGISTRY_FEES") return "Custas cartorárias";
  if (value.includes("motoboy")) return "Motoboy";
  if (transaction.transactionType === "INCOME" && transaction.advisoryAllocationCents > 0 && transaction.costAllocationCents === 0) return "Assessoria";
  if (transaction.transactionType === "INCOME" && transaction.costAllocationCents > 0 && transaction.advisoryAllocationCents === 0) return "Recursos para custas";
  return transaction.transactionType === "INCOME" ? "Outras entradas" : "Outras despesas";
}

export function calculateCategorySummary(transactions: RegistrationFinancialTransaction[]): RegistrationCategorySummary[] {
  const categories = ["Assessoria", "Recursos para custas", "ITBI", "Custas cartorárias", "Motoboy", "Devoluções", "Outras despesas"];
  const map = new Map<string, RegistrationCategorySummary>(categories.map((category) => [category, { category, incomeCents: 0, expenseCents: 0, balanceCents: 0 }]));
  const add = (category: string, incomeCents: number, expenseCents: number) => {
    const current = map.get(category) ?? { category, incomeCents: 0, expenseCents: 0, balanceCents: 0 };
    current.incomeCents += incomeCents;
    current.expenseCents += expenseCents;
    current.balanceCents = current.incomeCents - current.expenseCents;
    map.set(category, current);
  };
  for (const transaction of activeTransactions(transactions)) {
    if (transaction.transactionType === "INCOME") {
      if (transaction.advisoryAllocationCents > 0) add("Assessoria", transaction.advisoryAllocationCents, 0);
      if (transaction.costAllocationCents > 0) add("Recursos para custas", transaction.costAllocationCents, 0);
      const unallocatedCents = Math.max(transaction.amountCents - transaction.advisoryAllocationCents - transaction.costAllocationCents, 0);
      if (unallocatedCents > 0) add("Outras entradas", unallocatedCents, 0);
      continue;
    }
    if (transaction.transactionType !== "EXPENSE" && transaction.transactionType !== "REFUND") continue;
    const category = categoryName(transaction);
    add(category, 0, transaction.amountCents);
  }
  return [...map.values()];
}

export function calculateProcessSummary(
  records: RegistrationFinancialCaseWithMetrics[],
  transactions: RegistrationFinancialTransaction[]
): RegistrationProcessSummary[] {
  return records.map(({ financialCase, metrics }) => {
    const own = activeTransactions(transactions).filter((item) => item.caseId === financialCase.id);
    const receivedCents = own.filter((item) => item.transactionType === "INCOME").reduce((sum, item) => sum + item.amountCents, 0);
    const paidCents = own.filter((item) => item.transactionType === "EXPENSE" || item.transactionType === "REFUND").reduce((sum, item) => sum + item.amountCents, 0);
    return {
      caseId: financialCase.id, clientName: financialCase.clientName, processReference: financialCase.processReference,
      receivedCents, paidCents, balanceCents: receivedCents - paidCents,
      openedAt: financialCase.openedAt, serviceMonths: metrics.serviceMonths, monthlyCashCents: metrics.monthlyCashCents,
      projectedProfitCents: metrics.projectedProfitCents,
      pendingReceivableCents: metrics.outstandingTotalCents,
      refundableCents: metrics.status === "VALUE_TO_REFUND" ? metrics.availableBalanceCents : 0,
      status: metrics.status
    };
  });
}

export function calculateCashFlowReport(
  records: RegistrationFinancialCaseWithMetrics[],
  transactions: RegistrationFinancialTransaction[],
  filters: RegistrationFinancialReportFilters
): RegistrationCashFlowReport {
  const movementRecords = records.filter((record) => matchesCaseFilters(record, filters));
  const filteredRecords = movementRecords.filter((record) => matchesArchive(record, filters));
  const ids = new Set(movementRecords.map(({ financialCase }) => financialCase.id));
  const filteredTransactions = activeTransactions(transactions).filter((item) => ids.has(item.caseId) && item.transactionDate >= filters.startDate && item.transactionDate <= filters.endDate);
  const incomes = filteredTransactions.filter((item) => item.transactionType === "INCOME");
  const expenses = filteredTransactions.filter((item) => item.transactionType === "EXPENSE");
  const refunds = filteredTransactions.filter((item) => item.transactionType === "REFUND");
  const direct = filteredTransactions.filter((item) => item.transactionType === "DIRECT_CUSTOMER_PAYMENT");
  const bankTotals = new Map<string, { bank: string; amountCents: number }>();
  for (const income of incomes) {
    if (income.advisoryAllocationCents <= 0) continue;
    const bank = income.depositBank?.trim() || "Não informado";
    const key = bank.toLocaleLowerCase("pt-BR").normalize("NFD").replace(/\p{M}/gu, "");
    const total = bankTotals.get(key) ?? { bank, amountCents: 0 };
    total.amountCents += income.advisoryAllocationCents;
    bankTotals.set(key, total);
  }
  const netIncomeCents = incomes.reduce((sum, item) => sum + item.amountCents, 0);
  const operationalExpensesCents = expenses.reduce((sum, item) => sum + item.amountCents, 0);
  const refundsCents = refunds.reduce((sum, item) => sum + item.amountCents, 0);
  const netBalanceCents = netIncomeCents - operationalExpensesCents - refundsCents;
  const receivableCents = filteredRecords.reduce((sum, item) => sum + item.metrics.outstandingTotalCents, 0);
  const refundableCents = filteredRecords.reduce((sum, item) => sum + (item.metrics.status === "VALUE_TO_REFUND" ? item.metrics.availableBalanceCents : 0), 0);
  const pendingPaymentCents = filteredRecords.reduce((sum, { financialCase }) => sum +
    (costPending(financialCase.itbiPaymentStatus, financialCase.itbiAmountCents) ? financialCase.itbiAmountCents : 0) +
    (costPending(financialCase.registryCostsPaymentStatus, financialCase.registryCostsCents) ? financialCase.registryCostsCents : 0), 0);
  const divergenceCount = filteredRecords.filter(({ financialCase, metrics }) => metrics.complementRequiredCents > 0 || (Boolean(financialCase.financialFinalizedAt) && metrics.outstandingTotalCents > 0)).length;
  const paymentWithoutFundsCount = filteredRecords.filter(({ metrics }) => metrics.costBalanceCents < 0).length;
  const reconciledCount = filteredRecords.filter(({ metrics }) => metrics.status === "CONCILIATED" || metrics.status === "COMPLETED").length;
  const expenseToIncomePercent = netIncomeCents > 0 ? ((operationalExpensesCents + refundsCents) / netIncomeCents) * 100 : null;

  let healthStatus: RegistrationCashFlowReport["healthStatus"] = "HEALTHY";
  let healthExplanation = "Saldo não negativo e nenhuma divergência crítica no período.";
  if (netBalanceCents < 0 || (netIncomeCents === 0 && operationalExpensesCents + refundsCents > 0)) {
    healthStatus = "CRITICAL";
    healthExplanation = `As saídas superam as entradas em ${formatCentsBRL(Math.abs(netBalanceCents))}.`;
  } else if (paymentWithoutFundsCount > 0) {
    healthStatus = "CRITICAL";
    healthExplanation = `Existem ${paymentWithoutFundsCount} processo(s) com pagamentos sem recursos correspondentes registrados.`;
  } else if (receivableCents > 0 || pendingPaymentCents > 0 || divergenceCount > 0 || (expenseToIncomePercent !== null && expenseToIncomePercent >= 80)) {
    healthStatus = "ATTENTION";
    const reasons = [
      receivableCents > 0 ? `${formatCentsBRL(receivableCents)} a receber` : "",
      pendingPaymentCents > 0 ? `${formatCentsBRL(pendingPaymentCents)} de ITBI e custas a pagar` : "",
      divergenceCount > 0 ? `${divergenceCount} processo(s) com divergência` : "",
      expenseToIncomePercent !== null && expenseToIncomePercent >= 80 ? `saídas em ${Math.round(expenseToIncomePercent)}% das entradas` : ""
    ].filter(Boolean);
    healthExplanation = `${reasons.join(", ").replace(/^./, (letter) => letter.toUpperCase())}.`;
  }

  const monthMap = new Map<string, { incomeCents: number; expensesCents: number; refundsCents: number }>();
  for (const item of filteredTransactions) {
    const competence = item.transactionDate.slice(0, 7);
    const current = monthMap.get(competence) ?? { incomeCents: 0, expensesCents: 0, refundsCents: 0 };
    if (item.transactionType === "INCOME") current.incomeCents += item.amountCents;
    if (item.transactionType === "EXPENSE") current.expensesCents += item.amountCents;
    if (item.transactionType === "REFUND") current.refundsCents += item.amountCents;
    monthMap.set(competence, current);
  }
  let cumulativeBalanceCents = 0;
  const monthly = [...monthMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([competence, value]) => {
    const monthlyBalance = value.incomeCents - value.expensesCents - value.refundsCents;
    cumulativeBalanceCents += monthlyBalance;
    return { competence, ...value, netBalanceCents: monthlyBalance, cumulativeBalanceCents };
  });

  return {
    netIncomeCents, operationalExpensesCents, refundsCents, netBalanceCents,
    advisoryByBank: Array.from(bankTotals.values()).sort((a, b) => a.bank.localeCompare(b.bank, "pt-BR")),
    advisoryReceivedCents: incomes.reduce((sum, item) => sum + item.advisoryAllocationCents, 0),
    costFundsReceivedCents: incomes.reduce((sum, item) => sum + item.costAllocationCents, 0),
    itbiPaidCents: expenses.filter((item) => categoryName(item) === "ITBI").reduce((sum, item) => sum + item.amountCents, 0),
    registryFeesPaidCents: expenses.filter((item) => categoryName(item) === "Custas cartorárias").reduce((sum, item) => sum + item.amountCents, 0),
    directCustomerPaymentsCents: direct.reduce((sum, item) => sum + item.amountCents, 0),
    customerInterestCents: incomes.reduce((sum, item) => sum + item.customerInterestCents, 0),
    receivableCents, refundableCents, pendingPaymentCents, divergenceCount, reconciledCount, expenseToIncomePercent,
    healthStatus, healthExplanation, monthly, categories: calculateCategorySummary(filteredTransactions), processes: calculateProcessSummary(filteredRecords, filteredTransactions)
  };
}
