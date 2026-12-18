import { createProfileReport } from "../profile-analysis/profileReport";
import type { AutomatedIncomeResult } from "../../types/statementAnalysis";
import { formatCompetence, formatCurrencyBR } from "../income-analysis/formatters";
import { maskCpf, maskHolderName } from "../income-analysis/platforms/platformUtils";
import { getClassificationLabel, getConfidenceLabel, getReconciliationStatusLabel, getStabilityLabel } from "./presentationLabels";
import { fileInstitutionLabel, fileReadingLabel } from "./institutionSelection";
import { getInstitution } from "./institutionCatalog";

export function generateStatementAnalysisPdf(result: AutomatedIncomeResult, save = true) {
  const platform = result.analysisType === "PLATFORM_INCOME" ? result.platformIncomeResult : undefined;
  const { heading, line, amount, paragraph, entry, finish } = createProfileReport(
    platform ? "Renda de plataformas" : "Extratos Bancários"
  );
  line("Cliente ou processo", result.clientName || "Não informado");
  line("Data da análise", new Date(result.generatedAt).toLocaleDateString("pt-BR"));

  function download() {
    const pdf = finish();
    if (save) pdf.save(`goodcredit-relatorio-renda-${result.clientName || "analise"}.pdf`);
    return pdf;
  }

  function readingNotes() {
    heading("Leitura dos arquivos");
    result.files.forEach((file, index) => {
      const notes = [
        `Arquivo ${index + 1}: ${fileInstitutionLabel(file)} | ${file.institutionSelectionMethod === "MANUAL" ? `seleção manual: ${getInstitution(file.selectedInstitution)?.label || "Outra instituição"}` : "detecção automática"} | ${fileReadingLabel(file)} | leitor utilizado: ${file.parserId || "não executado"}`,
        ...new Set([...(file.incompatibilityWarnings || []), ...(file.warnings || [])]),
      ];
      notes.forEach(paragraph);
    });
  }

  if (platform) {
    heading("Resumo da análise");
    const platformStatus = {
      COMPLETE: "Análise concluída",
      INSUFFICIENT_DOCUMENTS: "Comprovantes insuficientes",
      HOLDER_MISMATCH: "Titulares divergentes",
      DUPLICATE_COMPETENCE: "Competência divergente",
      VALUE_DIVERGENCE: "Valores divergentes",
      REVIEW_REQUIRED: "Revisão necessária",
    }[platform.status];
    const usesAverage = platform.calculationMethod === "FOUR_MONTH_AVERAGE";
    const firstCompetence = result.months[0]?.competence;
    const lastCompetence = result.months.at(-1)?.competence;
    const competenceFact = usesAverage
      ? [
        "Período considerado",
        firstCompetence && lastCompetence
          ? `${formatCompetence(firstCompetence)} a ${formatCompetence(lastCompetence)}`
          : "Não definido",
      ]
      : [
        "Competência determinante",
        platform.determiningCompetence
          ? formatCompetence(platform.determiningCompetence)
          : "Não definida",
      ];
    const facts = [
      ["Plataforma", platform.platform],
      ["Titular", maskHolderName(platform.holderName)],
      ["CPF", maskCpf(platform.holderCpf)],
      ["Comprovantes selecionados", `${platform.selectedDocuments.length} de 4`],
      ["Renda considerada", formatCurrencyBR(result.confirmedMonthlyIncome)],
      competenceFact,
      ["Método", usesAverage ? "Média de 4 meses" : "Menor renda bruta"],
      ["Situação", platformStatus],
    ];
    facts.forEach(([label, value]) => line(label, String(value)));
    heading("Comprovantes mensais analisados");
    platform.selectedDocuments.forEach((document) => {
      const marker = !usesAverage && document.competence === platform.determiningCompetence
        ? " - menor renda bruta"
        : "";
      const month = document.competence ? formatCompetence(document.competence) : "Competência não identificada";
      amount(month + marker, formatCurrencyBR(document.grossIncome || 0));
    });
    readingNotes();
    heading("Metodologia e documentos desconsiderados");
    const notes = [
      platform.method,
      ...platform.ignoredDocuments.map((document) => {
        const reference = document.documentPeriod === "ANNUAL"
          ? `Resumo anual da ${document.platform}${document.periodStart ? ` — ${document.periodStart.slice(0, 4)}` : ""}`
          : `${document.platform} · ${document.competence ? formatCompetence(document.competence) : "competência não identificada"}`;
        return `${reference}: ${document.invalidReason || "Documento não selecionado."}`;
      }),
      ...platform.warnings,
    ];
    notes.forEach(paragraph);
    paragraph(
        usesAverage
          ? "Indicador interno de apoio à análise. A renda considerada corresponde à média aritmética das rendas brutas dos quatro comprovantes mensais mais recentes da mesma plataforma. Não representa aprovação bancária."
          : "Indicador interno de apoio à análise. A renda considerada corresponde ao menor valor bruto entre os quatro comprovantes mensais mais recentes da mesma plataforma. Não representa aprovação bancária."
    );
    return download();
  }

  heading("Resumo da análise");
  amount("Renda confirmada", formatCurrencyBR(result.confirmedMonthlyIncome));
  amount("Renda potencial", formatCurrencyBR(result.potentialMonthlyIncome));
  amount("Mediana", formatCurrencyBR(result.medianIncome));
  const facts = [
    ["Instituições", [...new Set(result.files.map(fileInstitutionLabel))].join(", ")],
    ["Meses completos", String(result.completeMonths)],
    ["Estabilidade", getStabilityLabel(result.stability)],
    ["Concentração maior pagador", `${(result.topPayerShare * 100).toFixed(1)}%`],
    ["Conciliação", getReconciliationStatusLabel(result.reconciliationStatus)],
    ["Confiança da extração", `${getConfidenceLabel(result.extractionConfidence)} (${Math.round(result.extractionConfidence * 100)}%)`],
    ["Confiança da classificação", `${getConfidenceLabel(result.classificationConfidence)} (${Math.round(result.classificationConfidence * 100)}%)`],
  ];
  facts.forEach(([label, value]) => line(label, value));

  result.months.forEach((month) => {
    heading(`Resultado por mês · ${formatCompetence(month.competence)}`, undefined, 6);
    amount("Renda confirmada", formatCurrencyBR(month.confirmedIncome));
    amount("Renda potencial", formatCurrencyBR(month.potentialIncome));
    paragraph(`${month.creditCount ?? "-"} créditos | brutos ${formatCurrencyBR(month.totalCredits)} | depósitos/transferências ${formatCurrencyBR(month.depositTransferCredits ?? month.totalCredits)} | débitos ${formatCurrencyBR(month.totalDebits)}`);
    paragraph(`Excluídos ${formatCurrencyBR(month.excludedAmount)} | pendentes ${formatCurrencyBR(month.pendingAmount)} | rendimentos financeiros ${formatCurrencyBR(month.financialYield || 0)} | próprias ${formatCurrencyBR(month.sameOwnerCredits || 0)} | excepcionais ${formatCurrencyBR(month.exceptionalCredits || 0)}`);
    if (month.managerReference !== undefined) paragraph(`Referência manual ${formatCurrencyBR(month.managerReference)} | diferença da renda classificada ${formatCurrencyBR(month.managerDifference || 0)}${month.managerDifference ? " - revisar referência/classificação; valores bancários preservados." : ""}`);
  });
  readingNotes();
  heading("Metodologia e pendências");
  result.explanation.forEach(paragraph);
  heading("Conciliação bancária");
  result.files.forEach((file, index) => paragraph(`Arquivo ${index + 1}: ${file.name || "Extrato sintético"} | créditos extraídos ${formatCurrencyBR(file.reconciliation.creditTotal)} / oficiais ${file.reconciliation.statementCreditTotal === null ? "não informados" : formatCurrencyBR(file.reconciliation.statementCreditTotal)} | débitos extraídos ${formatCurrencyBR(file.reconciliation.debitTotal)} / oficiais ${file.reconciliation.statementDebitTotal === null ? "não informados" : formatCurrencyBR(file.reconciliation.statementDebitTotal)} | ${getReconciliationStatusLabel(file.reconciliation.status)}`));
  const credits = result.transactions.filter(item => item.direction === "CREDIT");
  if (credits.length) heading("Créditos, classificações e justificativas", undefined, 5);
  credits.forEach((item) => {
    const fileIndex = result.files.findIndex((file) => file.id === item.sourceFileId);
    entry(
      `${item.date || "Data não identificada"} | ${formatCurrencyBR(item.amount)} | ${getClassificationLabel(item.classification)} | arquivo ${fileIndex + 1}, página ${item.sourcePage ?? "-"}, linha ${item.sourceRow ?? "-"}`,
      [
        `${item.description} | ${item.counterparty || "Contraparte não identificada"}. ${item.classificationReason}`,
        ...(item.reviewAudit || []).map(entry => `Revisão ${entry.reviewedAt} | ${entry.reviewedBy} | ${getClassificationLabel(entry.previousClassification)} -> ${getClassificationLabel(entry.newClassification)}: ${entry.reason}`),
      ]
    );
  });
  heading("Sobre a análise");
  paragraph("Indicador interno de apoio à análise. Não representa critério oficial de aprovação bancária. A validação final depende da documentação, coerência das movimentações e regras vigentes da instituição financeira.");
  return download();
}
