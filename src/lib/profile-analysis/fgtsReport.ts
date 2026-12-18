import { formatCurrencyBR } from "../financial";
import type { FgtsAnalysis, FgtsGroup } from "./fgts";
import { createProfileReport } from "./profileReport";

export const money = (value: number | null) => value === null ? "—" : formatCurrencyBR((value || 0) / 100);
export const balanceNote = "O saldo corresponde ao último lançamento lido. O valor para fins rescisórios é apresentado separadamente. A análise não verifica disponibilidade para saque.";

export function fgtsTotals(data: FgtsAnalysis): [string, number | null][] {
  return [
    ["Saldo anterior", data.opening],
    ["Depósitos", data.deposits],
    ["Juros e atualização monetária (JAM)", data.interest],
    ["Distribuição de resultados", data.distribution],
    ["Outros ajustes", data.adjustments],
    ["Saques", -data.withdrawals],
    ["Saldo do último lançamento", data.closing.balance],
    ["Diferença entre saldo informado e calculado", data.difference],
  ];
}

function writeAccount(report: ReturnType<typeof createProfileReport>, data: FgtsAnalysis) {
  report.line("Titular", data.holder || "—");
  report.line("Empregador", data.employer || "—");
  report.line("Admissão", data.admission || "—");
  if (data.departure) report.line("Afastamento", data.departure);
  report.line("Emissão do extrato", data.issued || "—");
  report.line("Movimentações", `${data.movements.length} lançamentos de ${data.movements[0].date} a ${data.closing.date}`);
  report.heading("Resumo da conta");
  report.amount("Saldo do último lançamento", money(data.closing.balance));
  report.amount("Valor para fins rescisórios", money(data.terminationBase));
  report.paragraph(balanceNote);
  report.line("Depósitos", `${data.depositCount} em ${data.periodCount} competências identificadas`);
  report.line("Indicados em atraso", String(data.late));
  report.heading("Conferência do saldo");
  fgtsTotals(data).forEach(([label, value]) => report.amount(label, money(value)));
  report.line("Conferência", data.reconciled ? "Saldo conferido" : "Revisão necessária");
  report.line("Leitura", data.ocr ? "OCR local" : "Texto do PDF");
  if (data.warnings.length) {
    report.heading("Pontos para conferência");
    data.warnings.forEach(report.paragraph);
  }
  report.heading("Histórico de movimentações", undefined, 4);
  report.table([
    { title: "Data", width: 22 },
    { title: "Lançamento", width: 80 },
    { title: "Valor", width: 31, right: true },
    { title: "Saldo", width: 33, right: true },
    { title: "Pág.", width: 14, right: true },
  ], data.movements.map(m => [
    m.date, m.label || "Descrição ilegível", money(m.value), money(m.balance), String(m.pageNumber),
  ]));
}

export function buildFgtsPdf(data: FgtsAnalysis, clientName?: string) {
  const report = createProfileReport("Extrato do FGTS", clientName);
  writeAccount(report, data);
  return report.finish();
}

export function buildFgtsGroupPdf(group: FgtsGroup, failedCount = 0, clientName?: string) {
  const report = createProfileReport("FGTS · Resumo por titular", clientName);
  report.line("Titular", group.accounts[0].holder || "—");
  report.line("Contas analisadas", String(group.accounts.length));
  report.amount("Soma dos últimos saldos", money(group.balance));
  report.paragraph(balanceNote);
  if (failedCount) report.paragraph(`Arquivos não lidos nesta seleção: ${failedCount}. Confira se há contas ausentes.`);
  group.warnings.forEach(report.paragraph);
  report.heading("Contas consideradas");
  group.accounts.forEach((doc, index) => {
    report.entry(`Conta ${index + 1} · ${doc.employer || "Empregador não identificado"}`, [
      `Emissão ${doc.issued || "—"}   |   Último lançamento ${doc.closing.date}   |   Saldo ${money(doc.closing.balance)}`,
    ]);
  });
  group.accounts.forEach((doc, index) => {
    report.newPage();
    report.heading(`Conta ${index + 1} de ${group.accounts.length}`);
    writeAccount(report, doc);
  });
  return report.finish();
}

export function downloadFgtsPdf(data: FgtsAnalysis, clientName?: string) {
  buildFgtsPdf(data, clientName).save("goodcredit-extrato-fgts.pdf");
}
