import { createProfileReport } from "../profileReport";
import type { CtpsAnalysis } from "../../../types/ctpsAnalysis";
import {
  CTPS_CONFIDENCE_LABEL,
  CTPS_CONTRACT_LABEL,
  formatCtpsCurrency,
  formatCtpsDate,
  formatEmploymentDuration,
  employmentDuration,
  maskCtpsCpf,
} from "./ctpsPresentation";

function safeFileName(value: string | null): string {
  return (value || "cliente").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "cliente";
}

export function buildCtpsSummaryPdf(analysis: CtpsAnalysis, clientName?: string) {
  const { heading, line, paragraph, finish } = createProfileReport("Carteira de Trabalho (CLT)", clientName);
  line("Titular", analysis.holder.name || "Não identificado");
  line("CPF", maskCtpsCpf(analysis.holder.cpf));
  line("Data da análise", new Date(analysis.document.analysisDate).toLocaleString("pt-BR"));

  heading("RESUMO PROFISSIONAL");
  line("Vínculos ativos", String(analysis.summary.activeEmploymentCount));
  line("Vínculos encerrados", String(analysis.summary.terminatedEmploymentCount));
  line("Salários vigentes", formatCtpsCurrency(analysis.summary.currentContractualIncome));
  line("Vínculo ativo mais antigo", formatCtpsDate(analysis.summary.oldestActiveAdmissionDate));

  heading("VÍNCULOS ATIVOS");
  const active = analysis.employments.filter((employment) => employment.status === "ACTIVE");
  if (!active.length) paragraph("Nenhum vínculo ativo identificado.");
  active.forEach((employment) => {
    paragraph(`${employment.employer.name || "Empregador não identificado"} | CNPJ ${employment.employer.cnpj || "—"} | ${employment.currentPosition || "Cargo não identificado"} | admissão ${formatCtpsDate(employment.admissionDate)} | ${formatEmploymentDuration(employmentDuration(employment.admissionDate, null, analysis.document.analysisDate))}.`);
  });

  heading("SALÁRIOS CONTRATUAIS VIGENTES");
  if (!active.length) paragraph("Não aplicável.");
  active.forEach((employment) => paragraph(`${employment.employer.name || "Empregador não identificado"}: ${formatCtpsCurrency(employment.currentSalary?.amount)} (${CTPS_CONFIDENCE_LABEL[employment.currentSalary?.confidence || "LOW"]} confiança).`));

  heading("HISTÓRICO PROFISSIONAL");
  const terminated = analysis.employments.filter((employment) => employment.status === "TERMINATED");
  if (!terminated.length) paragraph("Nenhum vínculo encerrado identificado.");
  terminated.forEach((employment) => paragraph(`${employment.employer.name || "Empregador não identificado"} | ${formatCtpsDate(employment.admissionDate)} a ${formatCtpsDate(employment.terminationDate)} | ${employment.currentPosition || "Cargo não identificado"} | ${CTPS_CONTRACT_LABEL[employment.contractType]}.`));

  heading("HISTÓRICO SALARIAL RESUMIDO");
  analysis.employments.forEach((employment) => {
    paragraph(`${employment.employer.name || "Empregador não identificado"}: ${employment.salaryHistory.length ? employment.salaryHistory.map((salary) => `${formatCtpsDate(salary.effectiveFrom)} — ${formatCtpsCurrency(salary.amount)}`).join("; ") : "sem anotações salariais estruturadas"}.`);
  });

  heading("ALERTAS / INCONSISTÊNCIAS");
  if (!analysis.alerts.length) paragraph("Nenhum alerta identificado.");
  analysis.alerts.forEach((alert) => paragraph(`[${alert.severity}] ${alert.message}`));

  heading("QUALIDADE DA LEITURA");
  line("Confiança", CTPS_CONFIDENCE_LABEL[analysis.quality.confidence]);
  line("Método", analysis.document.extractionMethod === "PDF_TEXT" ? "Camada de texto do PDF" : analysis.document.extractionMethod === "PDF_OCR" ? "OCR local" : "Texto do PDF + OCR local");
  line("Eventos reconhecidos", String(analysis.quality.recognizedEventCount));
  paragraph("Os valores apresentados correspondem às informações identificadas na Carteira de Trabalho analisada e não representam, isoladamente, aprovação ou renda aceita para fins de crédito.");
  return finish();
}

export function downloadCtpsSummaryPdf(analysis: CtpsAnalysis, clientName?: string): void {
  buildCtpsSummaryPdf(analysis, clientName).save(`goodcredit-ctps-${safeFileName(analysis.holder.name)}.pdf`);
}
