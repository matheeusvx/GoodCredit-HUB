import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { calculateAutomatedIncome } from "../../lib/statement-analysis/statementAnalysis";
import { IncomeAnalysisResult } from "./IncomeAnalysisResult";

describe("Resultado de extratos", () => {
  it("exibe o download padrão e mantém as ações específicas de extratos", () => {
    const result = calculateAutomatedIncome("Teste", [], []);
    const noop = () => undefined;
    const html = renderToStaticMarkup(
      <IncomeAnalysisResult result={result} onPdf={noop} onReview={noop} onSend={noop} />,
    );
    expect(html).toContain("Baixar relatório em PDF");
    expect(html).toContain("Revisar movimentações");
    expect(html).toContain("Enviar renda para Simulação");
    expect(html).not.toContain("Gerar relatório");
    expect(html).not.toContain("Nova análise");
  });
});
