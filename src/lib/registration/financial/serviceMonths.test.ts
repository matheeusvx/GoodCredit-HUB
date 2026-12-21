import { describe, expect, it } from "vitest";
import { monthlyAverage, serviceMonths } from "./serviceMonths";

describe("meses de atendimento na GoodCredit", () => {
  const item = { openedAt: "2025-12-30", financialFinalizedAt: null, archivedAt: null };
  it("conta meses de calendário, inclusive na virada de ano", () => {
    expect(serviceMonths(item, "2025-12-30")).toBe(1);
    expect(serviceMonths(item, "2026-02-01")).toBe(3);
  });
  it("para na finalização em São Paulo ou no arquivamento se não finalizado", () => {
    const archived = { ...item, archivedAt: "2026-03-10T10:00:00Z" };
    expect(serviceMonths(archived)).toBe(4);
    expect(serviceMonths({ ...archived, financialFinalizedAt: "2026-02-01T02:00:00Z" })).toBe(2);
  });
  it("não divide por zero e arredonda centavos de ganhos e perdas", () => {
    expect(monthlyAverage(100, serviceMonths(item, "2025-11-01"))).toBeNull();
    expect(monthlyAverage(101, 2)).toBe(51);
    expect(monthlyAverage(-101, 2)).toBe(-51);
    expect(monthlyAverage(null, 2)).toBeNull();
  });
});
