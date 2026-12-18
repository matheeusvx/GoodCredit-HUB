import { describe, expect, it } from "vitest";
import { parseIncomeTax } from "./incomeTax";
import { buildIncomeTaxPdf } from "./incomeTaxReport";

function example(legal = false) {
  const pages = [
    [
      "NOME: PESSOA TESTE",
      "CPF: 123.456.789-00",
      "DECLARAÇÃO DE AJUSTE ANUAL   EXERCÍCIO 2026 ANO-CALENDÁRIO 2025",
      "DEPENDENTES", "Sem Informações", "ALIMENTANDOS",
    ],
    [
      legal ? "RESUMO TRIBUTAÇÃO UTILIZANDO AS DEDUÇÕES LEGAIS" : "RESUMO TRIBUTAÇÃO UTILIZANDO O DESCONTO SIMPLIFICADO",
      "RENDIMENTOS TRIBUTÁVEIS",
      "Recebidos de Pessoa Jurídica pelo Titular 24.000,12",
      "Recebidos de Pessoa Jurídica pelos Dependentes 1.000,00",
      "Recebidos de Pessoa Física/Exterior pelo Titular 12.000,00",
      "Recebidos de Pessoa Física/Exterior pelos Dependentes 0,00",
      "Recebidos acumuladamente pelo titular 200,00",
      "Recebidos acumuladamente pelos dependentes 0,00",
      "Resultado tributável da Atividade Rural 100,00",
      legal ? "TOTAL 37.300,12" : "TOTAL DE RENDIMENTOS TRIBUTÁVEIS 37.300,12",
      legal ? "DEDUÇÕES" : "Desconto Simplificado 500,00",
      "TOTAL 500,00",
      "IMPOSTO DEVIDO IMPOSTO A RESTITUIR 0,00",
      "Base de cálculo do imposto 36.800,12 SALDO DE IMPOSTO A PAGAR 50,70",
    ],
    [
      "EVOLUÇÃO PATRIMONIAL",
      "Bens e direitos em 31/12/2024 2.500,00",
      "Bens e direitos em 31/12/2025 3.000,00",
      "Dívidas e ônus reais em 31/12/2024 0,00",
      "Dívidas e ôus reais em 31/12/2025 500,00",
      "Rendimentos isentos e não tributáveis 123,45",
      "Rendimentos sujeitos à tributação exclusiva/definitiva 40,00",
    ],
  ];
  return pages.flatMap((page, i) => page.map(text => ({ text, pageNumber: i + 1 })));
}

describe("Leitura do IRPF", () => {
  it("gera relatório com CPF mascarado, valores, páginas de origem e aviso de OCR", async () => {
    const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
    const pdf = buildIncomeTaxPdf(parseIncomeTax(example(true), true));
    const task = getDocument({ data: new Uint8Array(pdf.output("arraybuffer")), verbosity: 0 });
    try {
      const doc = await task.promise;
      expect(doc.numPages).toBe(1);
      const content = await (await doc.getPage(1)).getTextContent();
      const text = content.items.map(item => "str" in item ? item.str : "").join(" ");
      expect(text).toContain("***.456.789-**");
      expect(text).not.toContain("123.456.789-00");
      expect(text).toContain("3.000,01");
      expect(text).toContain("37.300,12");
      expect(text).toContain("pág. 3");
      expect(text).toContain("Leitura por OCR");
    } finally {
      await task.destroy();
    }
  });

  it.each([true, false])("confere categorias e isola apenas a renda regular do titular (deduções legais %s)", legal => {
    const result = parseIncomeTax(example(legal));
    expect(result).toMatchObject({
      year: 2025, exercise: 2026, cpf: "***.456.789-**", dependents: 0,
      regime: legal ? "Deduções legais" : "Desconto simplificado",
      total: 3730012, monthly: 300001, exempt: 12345, exclusive: 4000,
      refund: 0, payable: 5070, warnings: [],
      balances: [{ year: 2024, goods: 250000, debts: 0 }, { year: 2025, goods: 300000, debts: 50000 }],
    });
  });

  it("sinaliza OCR e mantém os campos ausentes sem valor", () => {
    const result = parseIncomeTax(example().filter(r => r.pageNumber !== 3), true);
    expect(result.warnings.join(" ")).toContain("OCR");
    expect(result.balances[1].goods).toBeNull();
    expect(result.exempt).toBeNull();
  });

  it("não confunde o total de deduções com o de rendimentos ausente", () => {
    const result = parseIncomeTax(example(true).filter(r => !r.text.includes("37.300")));
    expect(result.total).toBeNull();
    expect(result.monthly).toBeNull();
  });

  it("bloqueia a média se faltar uma categoria ou houver divergência de um centavo", () => {
    expect(parseIncomeTax(example().filter(r => !r.text.includes("Atividade Rural"))).monthly).toBeNull();
    const changed = example().map(r => ({ ...r, text: r.text.replace("37.300,12", "37.300,13") }));
    expect(parseIncomeTax(changed).monthly).toBeNull();
  });

  it("rejeita recibo isolado e declarações concatenadas", () => {
    expect(() => parseIncomeTax([{ pageNumber: 1, text: "RECIBO DE ENTREGA" }])).toThrow(/declaração/);
    expect(() => parseIncomeTax([...example(), ...example()])).toThrow(/mais de uma/);
  });
});
