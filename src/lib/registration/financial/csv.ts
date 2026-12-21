import { REGISTRATION_FINANCIAL_MODE_LABELS, REGISTRATION_FINANCIAL_STATUS_LABELS } from "./constants";
import { formatCentsBRL } from "./money";
import { DERIVED_COLLECTION_LABELS, deriveCollectionStatus } from "./collectionStatus";
import { formatDateBR, todayInSaoPaulo } from "./dates";
import type { RegistrationFinancialCaseWithMetrics } from "../../../types/registrationFinancial";

function collectionLabel(financialCase: RegistrationFinancialCaseWithMetrics["financialCase"], metrics: RegistrationFinancialCaseWithMetrics["metrics"]): string {
  const status = deriveCollectionStatus(financialCase, metrics);
  return status ? DERIVED_COLLECTION_LABELS[status] : "";
}

function quote(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function buildRegistrationFinancialCsv(records: RegistrationFinancialCaseWithMetrics[]): string {
  const header = ["Cliente", "Processo", "Cartório", "Cidade", "Modalidade", "Status", "Cobrança", "Assessoria pendente", "Saldo disponível", "Complemento", "Total combinado", "A receber", "Lucro previsto", "Resultado de caixa", "Atualizado em", "Início na GoodCredit", "Meses de atendimento", "Resultado médio mensal"];
  const rows = records.map(({ financialCase, metrics }) => [
    financialCase.clientName, financialCase.processReference, financialCase.registryOffice, financialCase.city,
    REGISTRATION_FINANCIAL_MODE_LABELS[financialCase.operationMode], REGISTRATION_FINANCIAL_STATUS_LABELS[metrics.status],
    collectionLabel(financialCase, metrics),
    formatCentsBRL(metrics.advisoryPendingCents), formatCentsBRL(metrics.availableBalanceCents), formatCentsBRL(metrics.complementRequiredCents),
    financialCase.agreedTotalCents ? formatCentsBRL(financialCase.agreedTotalCents) : "",
    formatCentsBRL(metrics.outstandingTotalCents), metrics.projectedProfitCents == null ? "" : formatCentsBRL(metrics.projectedProfitCents),
    formatCentsBRL(metrics.cashResultCents),
    new Date(financialCase.updatedAt).toLocaleString("pt-BR"), formatDateBR(financialCase.openedAt), metrics.serviceMonths,
    metrics.monthlyCashCents == null ? "" : formatCentsBRL(metrics.monthlyCashCents)
  ]);
  return `\uFEFF${[header, ...rows].map((row) => row.map(quote).join(";")).join("\r\n")}`;
}

export function downloadRegistrationFinancialCsv(records: RegistrationFinancialCaseWithMetrics[]): void {
  const blob = new Blob([buildRegistrationFinancialCsv(records)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `balancetes-cartoriais-${todayInSaoPaulo()}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}
