import { formatCurrencyBR } from "../financial";
import type { IncomeTaxAnalysis } from "./incomeTax";
import { createProfileReport } from "./profileReport";

export const money = (cents: number | null) => cents === null ? "—" : formatCurrencyBR(cents / 100);

export type TaxSection = {
  title: string;
  page?: number;
  rows: [string, number | null][];
};

export function taxSections(data: IncomeTaxAnalysis): TaxSection[] {
  const { income, summaryPage, assetsPage } = data;
  return [
    {
      title: "Rendimentos tributáveis", page: summaryPage,
      rows: [
        ["Titular · Pessoa jurídica", income.company],
        ["Titular · Pessoa física ou exterior", income.individual],
        ["Titular · Acumulados", income.accumulated],
        ["Dependentes · Pessoa jurídica", income.dependentCompany],
        ["Dependentes · Pessoa física ou exterior", income.dependentIndividual],
        ["Dependentes · Acumulados", income.dependentAccumulated],
        ["Resultado da atividade rural", income.rural],
      ],
    },
    {
      title: "Outros rendimentos", page: assetsPage,
      rows: [
        ["Isentos e não tributáveis", data.exempt],
        ["Tributação exclusiva ou definitiva", data.exclusive],
      ],
    },
    {
      title: "Ajuste anual", page: summaryPage,
      rows: [
        ["Imposto a restituir", data.refund],
        ["Saldo a pagar", data.payable],
      ],
    },
    ...data.balances.map(({ year, goods, debts }): TaxSection => ({
      title: `Patrimônio em 31/12/${year}`, page: assetsPage,
      rows: [
        ["Bens e direitos", goods],
        ["Dívidas e ônus reais", debts],
        ["Bens menos dívidas", goods !== null && debts !== null ? goods - debts : null],
      ],
    })),
  ];
}

export function buildIncomeTaxPdf(data: IncomeTaxAnalysis, clientName?: string) {
  const report = createProfileReport(`Imposto de Renda · Exercício ${data.exercise}`, clientName);
  report.line("Titular", data.name || "Não identificado");
  report.line("CPF", data.cpf || "—");
  report.line("Ano-calendário", `${data.year} · ${data.regime || "Regime não identificado"} · Dependentes ${data.dependents ?? "—"}`);
  report.heading("Resumo da declaração", data.summaryPage);
  report.amount("Média mensal do titular", money(data.monthly));
  report.amount("Rendimentos tributáveis anuais da declaração", money(data.total));
  report.paragraph("A média soma os rendimentos tributáveis do titular de pessoas jurídicas e de pessoas físicas ou do exterior e divide o total por 12. Confira a recorrência antes de usar esse valor na análise de crédito.");
  if (data.warnings.length) {
    report.heading("Pontos para conferência");
    data.warnings.forEach(report.paragraph);
  }
  for (const { title, page, rows } of taxSections(data)) {
    report.heading(title, page, rows.length);
    rows.forEach(([label, value]) => report.amount(label, money(value)));
  }
  return report.finish();
}

export function downloadIncomeTaxPdf(data: IncomeTaxAnalysis, clientName?: string) {
  buildIncomeTaxPdf(data, clientName).save(`goodcredit-irpf-${data.exercise}.pdf`);
}
