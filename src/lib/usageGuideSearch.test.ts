import { describe, expect, it } from "vitest";
import { USAGE_GUIDES } from "../data/usageGuideData";
import { filterUsageGuides, normalizeUsageGuideSearch } from "./usageGuideSearch";
import { buildUsageGuideInstructions } from "./usageGuideInstructions";

describe("usage guide data and search", () => {
  it("documents exactly the twelve active modules in navigation order", () => {
    expect(USAGE_GUIDES).toHaveLength(12);
    expect(new Set(USAGE_GUIDES.map((guide) => guide.id)).size).toBe(12);
    expect(new Set(USAGE_GUIDES.map((guide) => guide.anchor)).size).toBe(12);
    expect(USAGE_GUIDES.map((guide) => guide.id)).toEqual([
      "home",
      "esteira",
      "fluxograma",
      "amortization",
      "financing-simulation",
      "pro-soluto",
      "registration",
      "income-analysis",
      "document-checklist",
      "compliance-checklist",
      "fgts",
      "faq"
    ]);
  });

  it.each([
    ["FGTS", "fgts"],
    ["amortizacao", "amortization"],
    ["PRÓ-SOLUTO", "pro-soluto"],
    ["extrato", "income-analysis"],
    ["documentos", "document-checklist"],
    ["retorno", "esteira"],
    ["percurso", "fluxograma"],
    ["SIOPI", "compliance-checklist"],
    ["carteira de trabalho", "income-analysis"]
  ])("finds %s without case or accent sensitivity", (query, expectedId) => {
    expect(filterUsageGuides(USAGE_GUIDES, query).some((guide) => guide.id === expectedId)).toBe(true);
  });

  it.each(["Registro", "ITBI", "SBC", "Diadema", "custas", "cartório", "balancete", "assessoria", "Santo Andre", "Sao Paulo", "Guarulhos", "Maua", "aliquota", "deducao", "em desenvolvimento"])(
    "finds the Registration guide using %s",
    (query) => {
      expect(filterUsageGuides(USAGE_GUIDES, query).map((guide) => guide.id)).toContain("registration");
    }
  );

  it("defines the Registration anchor, destination and copied instructions", () => {
    const guide = USAGE_GUIDES.find((item) => item.id === "registration");
    expect(guide).toMatchObject({ anchor: "registro", destination: "registration" });
    expect(guide).toBeDefined();

    const instructions = buildUsageGuideInstructions(guide!);
    expect(instructions).toContain("Cidades que calculam: São Bernardo do Campo, Diadema e São Paulo.");
    expect(instructions).toContain("Passo a passo:");
    expect(instructions).toContain("Principais cuidados:");
    expect(instructions).toContain("O Balancete Cartorial separa assessoria e custas em cada recebimento.");
  });

  it("normalizes accents and duplicate spaces", () => {
    expect(normalizeUsageGuideSearch("  SIMULAÇÃO   de Crédito ")).toBe("simulacao de credito");
  });

  it("does not use forbidden guide names", () => {
    const serialized = JSON.stringify(USAGE_GUIDES);
    expect(serialized).not.toContain("Guia dos Módulos");
    expect(serialized).not.toContain("Manual dos Módulos");
  });
});
