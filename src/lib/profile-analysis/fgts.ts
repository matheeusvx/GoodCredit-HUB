type Line = { text: string; pageNumber: number };
const normalize = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .toUpperCase().replace(/\s+/g, " ").trim();
const months = "JANEIRO FEVEREIRO MARCO ABRIL MAIO JUNHO JULHO AGOSTO SETEMBRO OUTUBRO NOVEMBRO DEZEMBRO".split(" ");
const date = /\b\d{2}\/\d{2}\/\d{4}\b/;
const currency = /(-?\s*R\$\s*-?\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2})/g;

function cents(text?: string) {
  if (!text) return null;
  const value = Number(text.replace(/[^\d-]/g, ""));
  return Number.isSafeInteger(value) ? value : null;
}

function classify(label: string) {
  if (/\bSAQUE\b/.test(label)) return "Saques";
  if (/\bDEPOSITO\b/.test(label)) return "Depósitos";
  if (/\bJAM\b/.test(label)) return "Juros e atualização monetária";
  if (/DIST.*RESULTADO/.test(label)) return "Distribuição de resultados";
  return "Outros ajustes";
}

function competence(label: string) {
  const match = label.match(/([A-Z]+) (\d{4})$/);
  if (!match) return null;
  const month = months.indexOf(match[1]);
  return month < 0 ? null : match[2] + "-" + String(month + 1).padStart(2, "0");
}

export function parseFgts(lines: Line[], ocr = false) {
  const rows = lines.map(l => ({ ...l, key: normalize(l.text) }));
  const headers = rows.filter(r => r.key.includes("EMPREGADOR") && r.key.includes("ADMISSAO"));
  const start = rows.findIndex(r => r.key.startsWith("SALDO ANTERIOR"));
  if (headers.length > 1 || rows.filter(r => r.key.startsWith("SALDO ANTERIOR")).length > 1) {
    throw new Error("Há mais de uma conta no arquivo. Selecione um extrato por vez.");
  }
  if (!headers.length || start < 0 || !rows.some(r => /DATA LANCAMENTO VALOR TOTAL/.test(r.key))) {
    throw new Error("Selecione o extrato completo do FGTS com identificação, saldo anterior e histórico de movimentações.");
  }
  const header = rows.slice(0, start);
  const identification = header.map(row => row.key).join(" ");
  const pis = identification.match(/\b\d{3}\.\d{5}\.\d{2}-\d\b/)?.[0];
  const account = identification.match(/\b(\d{10,16}\s*\/\s*\d+)\s*-\s*FGC/)?.[1].replace(/\s/g, "");
  const index = rows.indexOf(headers[0]);
  const holder = header[index - 1]?.text.trim();
  const work = header.findIndex(r => /CARTEIRA DE TRABALHO/.test(r.key));
  const employment = header.slice(index + 1, work < 0 ? index + 3 : work)
    .map(r => r.text).join(" ").replace(/N[º°O]? DA CONTA.*/i, "");
  const admission = employment.match(date)?.[0];
  const employer = employment.replace(date, "").replace(/\b\d{3}[. ]?\d{5}[. ]?\d{2}[- ]?\d\b/g, "")
    .replace(/\s+/g, " ").trim();
  const dismissal = header.find(r => r.key.includes("AFASTAMENTO"));
  const dates = dismissal ? header[header.indexOf(dismissal) + 1]?.key.match(/\d{2}\/\d{2}\/\d{4}/g) : null;
  const issued = rows.find(r => r.key.includes("EMITIDO EM"))?.key.match(date)?.[0];
  const baseIndex = header.findIndex(r => /FINS RES?C/.test(r.key));
  const terminationBase = baseIndex < 0 ? null : cents(header[baseIndex + 1]?.key.match(currency)?.[0]);
  const opening = cents(rows[start].key.match(/-?\s*[\d.]+,\d{2}$/)?.[0]);
  const warnings: string[] = [];
  if (ocr) warnings.push("Leitura por OCR. Confira os valores e as datas no PDF original.");
  if (!holder || !employer || !admission || !issued || terminationBase === null) warnings.push("Identificação incompleta. Confira os campos com traço.");
  const sequence = new Set<number>();
  const issues = new Set<number>();
  const movements = rows.flatMap(({ key, pageNumber }, i) => {
    if (i <= start) return [];
    if (!/^\d{2}\/\d{2}\/\d{4}/.test(key)) {
      if (key.includes("R$")) issues.add(pageNumber);
      return [];
    }
    const values = [...key.matchAll(currency)];
    const value = cents(values[0]?.[0]);
    const balance = cents(values[1]?.[0]);
    if (values.length !== 2 || value === null || balance === null) {
      issues.add(pageNumber);
      return [];
    }
    // Em alguns PDFs a descrição ocupa as linhas acima e abaixo da data.
    let label = key.slice(10, values[0].index).trim();
    const before = rows[i - 1], after = rows[i + 1];
    if (!label && before.pageNumber === pageNumber && after?.pageNumber === pageNumber &&
        /DEPOSITO|DIST RESULTADO/.test(before.key) && /^(\d{2}\/)?\d{4}$/.test(after.key)) {
      label = before.key + " " + after.key;
    }
    const kind = classify(label);
    const period = kind === "Depósitos" ? competence(label) : null;
    if (!label || (kind === "Saques" && value > 0) ||
        (kind === "Depósitos" && (!period || value < 0))) issues.add(pageNumber);
    return [{ date: key.slice(0, 10), label, kind, period, value, balance, pageNumber, late: kind === "Depósitos" && label.includes("ATRASO") }];
  });
  if (!movements.length) throw new Error("Nenhuma movimentação legível. Confira o histórico do extrato do FGTS.");
  let previous = opening;
  for (let i = 0; i < movements.length; i++) {
    const current = movements[i], next = movements[i + 1];
    if (previous !== null && previous + current.value !== current.balance) {
      // Algumas distribuições aparecem antes do depósito que compõe seu saldo.
      // Verificar a ordem contábil sem reordenar o histórico impresso.
      if (next && previous + next.value === next.balance && next.balance + current.value === current.balance) {
        sequence.add(current.pageNumber);
        i++;
      } else {
        issues.add(current.pageNumber);
      }
    }
    previous = current.balance;
  }
  if (sequence.size) warnings.push(`A ordem dos saldos difere da ordem impressa no PDF (pág. ${[...sequence].join(", ")}). O histórico mantém a sequência original.`);
  if (opening === null) warnings.push("Saldo anterior não identificado. Não foi possível conferir o saldo final.");
  if (issues.size) warnings.push(`Confira os lançamentos e saldos nas páginas ${[...issues].join(", ")}. Os totais podem estar incompletos.`);
  const deposits = movements.filter(m => m.kind === "Depósitos");
  const periods = new Set(deposits.map(m => m.period).filter((p): p is string => !!p));
  const sum = (kind: string) => movements.reduce((total, m) => total + (m.kind === kind ? m.value : 0), 0);
  const late = deposits.filter(m => m.late).length;
  const closing = movements[movements.length - 1];
  const difference = opening === null ? null : closing.balance - movements.reduce((total, m) => total + m.value, opening);
  return {
    holder, employer, admission, departure: dates?.[1], issued, terminationBase, opening, pis, account,
    movements, warnings, closing, difference, reconciled: !issues.size && difference === 0, late, periodCount: periods.size,
    depositCount: deposits.length, deposits: sum("Depósitos"), withdrawals: -sum("Saques"),
    interest: sum("Juros e atualização monetária"), distribution: sum("Distribuição de resultados"),
    adjustments: sum("Outros ajustes"), ocr,
  };
}

export type FgtsAnalysis = ReturnType<typeof parseFgts>;

function recency(data: FgtsAnalysis) {
  const sortable = (value: string) => value.split("/").reverse().join("");
  return sortable(data.issued || data.closing.date) + sortable(data.closing.date);
}

export function groupFgts(documents: FgtsAnalysis[]) {
  const groups = new Map<string, FgtsAnalysis[]>();
  documents.forEach((doc, index) => {
    const key = doc.pis && doc.holder ? doc.pis + normalize(doc.holder) : `unknown-${index}`;
    const group = groups.get(key) ?? [];
    group.push(doc);
    groups.set(key, group);
  });
  return [...groups.values()].map(group => {
    const accounts: FgtsAnalysis[] = [];
    const duplicates: FgtsAnalysis[] = [];
    const seen = new Set<string>();
    for (const doc of group.sort((a, b) => recency(b).localeCompare(recency(a)))) {
      if (doc.account && seen.has(doc.account)) {
        duplicates.push(doc);
      } else {
        accounts.push(doc);
        if (doc.account) seen.add(doc.account);
      }
    }
    const warnings: string[] = [];
    if (groups.size > 1) warnings.push("Titulares diferentes ou identificação incompleta. Os grupos foram separados.");
    if (duplicates.length) warnings.push(`${duplicates.length} extrato(s) repetido(s). Apenas o mais recente de cada conta foi considerado.`);
    const conflicting = duplicates.some(doc => accounts.some(other =>
      doc.account === other.account && recency(doc) === recency(other) && doc.closing.balance !== other.closing.balance));
    if (conflicting) warnings.push("Extratos da mesma conta e data têm saldos diferentes. Confira os arquivos antes de somar.");
    const verified = accounts.every(doc => doc.account && doc.reconciled);
    if (!verified) warnings.push("Conta não identificada ou saldo pendente de conferência. Soma indisponível.");
    const balance = verified && !conflicting ? accounts.reduce((sum, doc) => sum + doc.closing.balance, 0) : null;
    return { accounts, duplicates, warnings, balance };
  });
}

export type FgtsGroup = ReturnType<typeof groupFgts>[number];
