import type { ReconstructedPdfLine } from "../../../../types/pdfImport";
import type {
  PlatformDocumentDetection,
  PlatformIncomeDocument,
  PlatformParserContext,
  PlatformValueEvidence,
} from "../../../../types/platformIncome";
import { normalizeCpf, normalizePlatformText, parsePlatformMoney, PLATFORM_MONTHS } from "../platformUtils";

const MONTHLY_PERIOD = /^(?:entenda como seus ganhos com corridas foram calculados em )?([a-z]+) (?:de )?(\d{4})$/;
const MONEY = /-?r\$(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}/g;

function extractValues(
  rows: Array<{ compact: string; pageNumber: number }>,
  label: string,
  priority: number
): PlatformValueEvidence[] {
  const compactLabel = normalizePlatformText(label).replace(/\s+/g, "");
  const labelPattern = new RegExp("^(?:" + compactLabel + ")+");
  return rows.flatMap((row, index) => {
    if (!row.compact.startsWith(compactLabel)) return [];
    // The PDF can repeat the label and amount or place them on consecutive baselines.
    const inline = row.compact.replace(labelPattern, "");
    const next = rows[index + 1];
    const amounts = inline || (next?.pageNumber === row.pageNumber ? next.compact : "");
    const matches = amounts.match(MONEY);
    if (!matches || matches.join("") !== amounts) return [];
    const values = new Set(matches.map(parsePlatformMoney));
    return [...values].flatMap((value) => value === null ? [] : [{ label, value, pageNumber: row.pageNumber, priority }]);
  });
}

export function parse99IncomeDocument(
  lines: ReconstructedPdfLine[],
  context: PlatformParserContext,
  detection: PlatformDocumentDetection
): PlatformIncomeDocument {
  const rows = lines.map((line) => {
    const normalized = normalizePlatformText(line.text);
    return { ...line, normalized, compact: normalized.replace(/\s+/g, "") };
  });
  const competences = new Set(rows.flatMap(({ normalized }) => {
    const match = normalized.match(MONTHLY_PERIOD);
    if (!match) return [];
    const month = PLATFORM_MONTHS[match[1]];
    return typeof month === "number" ? [match[2] + "-" + String(month).padStart(2, "0")] : [];
  }));
  const competence = competences.size === 1 ? [...competences][0] : null;
  const [year, month] = competence?.split("-").map(Number) ?? [];
  const lastDay = competence ? new Date(Date.UTC(year, month, 0)).getUTCDate() : null;

  const text = lines.map((line) => line.text).join(" ").replace(/\s+/g, " ");
  const holderName = text.match(/agradecemos por escolher a 99\s*,\s*([\p{L}][\p{L} .'-]{3,139})!/iu)?.[1].trim() || null;
  const cpfs = new Set(rows.flatMap(({ compact }) => {
    const cpf = normalizeCpf(compact.match(/cpf:?(\d{3}\.?\d{3}\.?\d{3}-?\d{2})(?!\d)/)?.[1] ?? null);
    return cpf ? [cpf] : [];
  }));
  const holderCpf = cpfs.size === 1 ? [...cpfs][0] : null;

  const grossIncomeEvidence = [
    ...extractValues(rows, "Total de ganhos brutos", 1),
    ...extractValues(rows, "Ganhos brutos", 2),
  ];
  const grossIncome = grossIncomeEvidence[0]?.value ?? null;
  const netIncome = extractValues(rows, "Ganhos líquidos", 1)[0]?.value ?? null;
  const divergentGross = grossIncomeEvidence.some(({ value }) => value !== grossIncome);
  const issues = [
    divergentGross ? "Existem valores brutos divergentes no mesmo documento." : null,
    competences.size > 1 ? "As competências do resumo e da análise detalhada não coincidem." : null,
    !competences.size ? "A competência mensal não foi identificada." : null,
    grossIncome === null || grossIncome < 0 ? "O total de ganhos brutos não foi identificado com segurança." : null,
    cpfs.size > 1 ? "O documento contém mais de um CPF de titular." : null,
    !cpfs.size && !holderName ? "O titular do comprovante não foi identificado." : null,
    detection.confidence < 0.75 ? "A identificação institucional da plataforma exige revisão." : null,
  ].filter((issue): issue is string => issue !== null);
  const [invalidReason = null, ...warnings] = issues;

  return {
    id: context.id,
    fileName: context.fileName,
    platform: "99",
    documentPeriod: competence ? "MONTHLY" : "UNKNOWN",
    holderName,
    holderCpf,
    competence,
    periodStart: competence ? competence + "-01" : null,
    periodEnd: competence ? competence + "-" + lastDay : null,
    grossIncome,
    netIncome,
    grossIncomeEvidence,
    documentConfidence: Math.min(issues.length ? 0.74 : 0.99, detection.confidence),
    extractionMethod: context.extractionMethod,
    parserId: "99-income-v1",
    pageCount: context.pageCount,
    isValidForIncomeCalculation: invalidReason === null,
    invalidReason,
    warnings,
  };
}
