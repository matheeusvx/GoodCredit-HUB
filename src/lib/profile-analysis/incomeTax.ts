type Line = { text: string; pageNumber: number };

const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toUpperCase().replace(/\s+/g, " ").trim();

// Trabalhar em centavos permite conferir o total sem tolerância de arredondamento.
function amount(text?: string): number | null {
  const match = text?.match(/(?:^| )(-?(?:\d{1,3}(?:\.\d{3})+|\d+)),(\d{2})$/);
  if (!match) return null;
  const cents = Number(match[1].replaceAll(".", "") + match[2]);
  return Number.isSafeInteger(cents) ? cents : null;
}

export function parseIncomeTax(lines: Line[], ocr = false) {
  const rows = lines.map(line => ({ ...line, key: normalize(line.text) }));
  const headers = rows.filter(row => row.key.includes("AJUSTE ANUAL"));
  const periods = new Set(headers.map(row => row.key.match(/EXERCICIO (20\d\d) ANO[- ]CALENDARIO (20\d\d)/)?.[0]).filter(Boolean));
  const years = [...periods][0]?.match(/20\d\d/g);
  const summaries = rows.filter(row => /^RESUMO\b/.test(row.key));
  const cpfs = new Set(rows.map(row => row.key.match(/^CPF: ?(\d{3}\.\d{3}\.\d{3}-\d{2})/)?.[1]).filter(Boolean));
  if (periods.size > 1 || summaries.length > 1 || cpfs.size > 1) {
    throw new Error("Foram encontrados dados de mais de uma declaração. Selecione um PDF por vez.");
  }
  if (!years || +years[0] !== +years[1] + 1 || !summaries.length) {
    throw new Error("Não foi possível localizar o exercício e o resumo do IRPF. Selecione a declaração de ajuste anual completa e legível.");
  }
  const year = Number(years[1]);
  const summaryPage = summaries[0].pageNumber;
  const summary = rows.filter(row => row.pageNumber === summaryPage).map(row => row.key);
  const regime = summary.some(s => s.includes("DEDUCOES LEGAIS")) ? "Deduções legais"
    : summary.some(s => s.includes("DESCONTO SIMPLIFICADO")) ? "Desconto simplificado" : null;
  const start = summary.findIndex(s => /^RENDIMENTOS TRIBUTAVEIS/.test(s));
  const end = summary.findIndex((s,i) => i > start && /^(DEDUCOES$|DESCONTO SIMPLIFICADO|BASE DE CALCULO)/.test(s));
  const taxable = start < 0 ? [] : summary.slice(start + 1, end < 0 ? undefined : end);
  const read = (pattern: RegExp) => amount(taxable.find(s => pattern.test(s)));
  const income = {
    company: read(/^RECEBIDOS DE PESSOA JURIDICA PELO TITULAR/),
    individual: read(/^RECEBIDOS DE PESSOA FISICA.* PELO TITULAR/),
    accumulated: read(/^RECEBIDOS ACUMULADAMENTE PELO TITULAR/),
    dependentCompany: read(/^RECEBIDOS DE PESSOA JURIDICA PELOS DEPENDENTES/),
    dependentIndividual: read(/^RECEBIDOS DE PESSOA FISICA.* PELOS DEPENDENTES/),
    dependentAccumulated: read(/^RECEBIDOS ACUMULADAMENTE PELOS DEPENDENTES/),
    rural: read(/^RESULTADO TRIBUTAVEL DA ATIVIDADE RURAL/),
  };
  const total = read(/^TOTAL\b/);
  const parts = Object.values(income);
  if (total === null && parts.every(v => v === null)) throw new Error("Rendimentos ilegíveis no resumo. Confira a qualidade do PDF.");
  const reconciled = total !== null && parts.every(v => v !== null) && parts.reduce((a,b) => a + b, 0) === total;
  const monthly = reconciled && income.company !== null && income.individual !== null
    ? Math.round((income.company + income.individual) / 12) : null;

  const assetsPage = rows.find(row => row.pageNumber >= summaryPage && row.key.includes("EVOLUCAO PATRIMONIAL"))?.pageNumber;
  const assets = rows.filter(row => row.pageNumber === assetsPage);
  const balance = (date: number) => {
    const readDate = (prefix: string) => amount(assets.find(row => row.key.startsWith(prefix) && row.key.includes(`31/12/${date} `))?.key);
    return { year: date, goods: readDate("BENS E DIREITOS"), debts: readDate("DIVIDAS E") };
  };
  const balances = [balance(year - 1), balance(year)];
  const exempt = amount(assets.find(row => row.key.startsWith("RENDIMENTOS ISENTOS"))?.key);
  const exclusive = amount(assets.find(row => row.key.startsWith("RENDIMENTOS SUJEITOS A TRIBUTACAO EXCLUSIVA"))?.key);
  const payable = amount(summary.find(s => /SALDO (DE )?IMPOSTO A PAGAR/.test(s)));
  const refund = amount(summary.find(s => s.includes("IMPOSTO A RESTITUIR")));
  const dependentsIndex = rows.findIndex(row => row.key === "DEPENDENTES");
  const endDependents = rows.findIndex((row,i) => i > dependentsIndex && row.key === "ALIMENTANDOS");
  const section = dependentsIndex >= 0 && endDependents > dependentsIndex ? rows.slice(dependentsIndex + 1, endDependents) : [];
  const dependents = section.some(r => r.key === "SEM INFORMACOES") ? 0
    : section.filter(r => /^\d{2} /.test(r.key) && /\d{3}\.\d{3}\.\d{3}-\d{2}/.test(r.key)).length || null;
  const name = rows.find(row => /^NOME:/.test(row.key))?.text.replace(/^nome:\s*/i, "").split(/\s{3,}|\s+CPF:/i)[0].trim();
  const cpf = [...cpfs][0]?.replace(/^\d{3}(.*)-\d{2}$/, "***$1-**");
  const warnings: string[] = [];
  if (ocr) warnings.push("Leitura por OCR. Confira os dados e valores no PDF original.");
  if (!reconciled) warnings.push("Os rendimentos estão incompletos ou a soma diverge do total declarado. Média mensal indisponível.");
  if (!name || !cpf || !regime || dependents === null || [exempt, exclusive, payable, refund, ...balances.flatMap(b => [b.goods,b.debts])].includes(null)) {
    warnings.push("Há campos não identificados. Confira os itens marcados com traço no documento.");
  }
  return { name, cpf, year, exercise: Number(years[0]), regime, dependents, summaryPage, assetsPage,
    income, total, monthly, balances, exempt, exclusive, payable, refund, warnings, ocr };
}

export type IncomeTaxAnalysis = ReturnType<typeof parseIncomeTax>;
