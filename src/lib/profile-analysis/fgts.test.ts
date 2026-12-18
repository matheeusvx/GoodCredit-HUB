import { describe, expect, it } from "vitest";
import { groupFgts, parseFgts } from "./fgts";
import { buildFgtsGroupPdf, buildFgtsPdf } from "./fgtsReport";

const header = [
  "TITULAR TESTE", "EMPREGADOR   DATA DE ADMISSÃO   PIS/PASEP",
  "EMPRESA", "01/02/2022 000.00000.00-0", "TESTE", "Nº DA CONTA (COD.",
  "CARTEIRA DE TRABALHO INSCRIÇÃO DO EMPREGADOR",
  "0000000000000 / 1234 - FGC/SP",
  "DATA DE OPÇÃO DATA E CÓDIGO DE AFASTAMENTO CATEGORIA", "01/02/2022 1",
  "TIPO DE CONTA TAXA DE JUROS VALOR PARA FINS RECISÓRIOS",
  "OPTANTE 3 % A.A R$ 2.000,99",
  "DATA LANÇAMENTO VALOR TOTAL", "SALDO ANTERIOR 0,00 1.000,00",
].map(text => ({ text, pageNumber: 1 }));

const example = [
  "01/03/2022 115-DEPOSITO FEVEREIRO 2022 R$ 250,00 R$ 1.250,00",
  "02/03/2022 CREDITO DE JAM 0,003000 R$ 1,25 R$ 1.251,25",
  "03/03/2022 SAQUE JAM - COD 60E -R$ 1,25 R$ 1.250,00",
  "04/03/2022 SAQUE DEP - COD 60E R$ - 50,00 R$ 1.200,00",
  "AC CRED DIST RESULTADO ANO BASE", "05/03/2022 R$ 2,00 R$ 1.202,00", "12/2021",
  "115-DEPOSITO EM ATRASO FEVEREIRO", "06/03/2022 R$ 10,00 R$ 1.212,00", "2022",
  "Histórico emitido em: 07/03/2022 - 08:00",
].map(text => ({ text, pageNumber: 2 }));

describe("Extrato do FGTS", () => {
  it("soma contas distintas, preserva o extrato mais recente e exporta apenas uma vez por conta", () => {
    const doc = parseFgts([...header, ...example]);
    const previous = { ...doc, issued: "28/02/2022" };
    const [group] = groupFgts([previous, doc, { ...doc, account: "outra" }]);
    expect(group.balance).toBe(242400);
    expect(group.duplicates).toEqual([previous]);
    const output = buildFgtsGroupPdf(group, 0, "CLIENTE INFORMADO").output();
    expect(output).toContain("CLIENTE INFORMADO");
    expect(output).toContain("TITULAR TESTE");
    expect(output).toContain("2.424,00");
    expect(output.match(/DEPOSITO EM ATRASO/g)).toHaveLength(2);
    expect(output).not.toContain("000.00000.00-0");
    expect(output).not.toContain("0000000000000");
  });

  it("separa titulares e não soma contas incertas ou conflitantes", () => {
    const doc = parseFgts([...header, ...example]);
    expect(groupFgts([doc, { ...doc, pis: "outro" }, { ...doc, pis: undefined }])).toHaveLength(3);
    expect(groupFgts([doc, { ...doc, account: undefined }])[0].balance).toBeNull();
    expect(groupFgts([doc, { ...doc, closing: { ...doc.closing, balance: 0 } }])[0].balance).toBeNull();
  });

  it("reconstrói descrições partidas e concilia os dois formatos de saque", () => {
    const a = parseFgts([...header, ...example]);
    expect(a).toMatchObject({
      holder: "TITULAR TESTE", employer: "EMPRESA TESTE", admission: "01/02/2022", issued: "07/03/2022",
      opening: 100000, deposits: 26000, withdrawals: 5125, interest: 125, distribution: 200,
      terminationBase: 200099, closing: { balance: 121200 }, reconciled: true, difference: 0,
      depositCount: 2, periodCount: 1, late: 1, warnings: [],
    });
    expect(a.movements).toHaveLength(6);
    expect(a.closing.period).toBe("2022-02");
  });

  it("mantém a ordem do PDF e indica inversão de dois saldos consecutivos", () => {
    const a = parseFgts([...header, example[1], example[0], ...example.slice(2)]);
    expect(a.reconciled).toBe(true);
    expect(a.movements[0].value).toBe(125);
    expect(a.warnings.join(" ")).toContain("ordem");
  });

  it("sinaliza valores ausentes, divergências e leitura por OCR", () => {
    const a = parseFgts([...header, ...example.slice(1)], true);
    expect(a.reconciled).toBe(false);
    expect(a.difference).toBe(25000);
    expect(a.warnings.join(" ")).toContain("OCR");
    const failed = parseFgts([...header, ...example, { text: "10/03/2022 SAQUE R$ ??", pageNumber: 3 }]);
    expect(failed.reconciled).toBe(false);
    expect(failed.warnings.join(" ")).toContain("páginas 3");
  });

  it("recusa documentos sem histórico e contas concatenadas", () => {
    expect(() => parseFgts([])).toThrow(/extrato completo/);
    expect(() => parseFgts(header)).toThrow(/movimentação/);
    expect(() => parseFgts([...header, ...example, ...header])).toThrow(/conta/);
  });

  it("exporta o histórico completo e repete os cabeçalhos sem incluir o PIS", () => {
    const a = parseFgts([...header, ...example]);
    const pdf = buildFgtsPdf({ ...a, movements: Array(12).fill(a.movements).flat() });
    const output = pdf.output();
    expect(pdf.getNumberOfPages()).toBeGreaterThan(1);
    expect(output.match(/DEPOSITO EM ATRASO/g)).toHaveLength(12);
    expect(output.match(/Lançamento/g)).toHaveLength(pdf.getNumberOfPages());
    expect(output).not.toContain("000.00000.00-0");
    expect(output).toContain("2.000,99");
    expect(output).toContain("1.212,00");
  });
});
