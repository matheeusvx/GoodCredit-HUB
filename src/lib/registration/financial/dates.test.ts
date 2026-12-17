import { describe, expect, it } from "vitest";
import { formatDateBR, maskDateBR, monthRange, parseDateBR, todayInSaoPaulo } from "./dates";

describe("datas do balancete", () => {
  it("usa o dia de São Paulo, não o de Londres, depois das 21h", () => {
    expect(todayInSaoPaulo(new Date("2026-12-18T01:30:00Z"))).toBe("2026-12-17");
    expect(todayInSaoPaulo(new Date("2026-12-18T03:30:00Z"))).toBe("2026-12-18");
  });
  it("mostra e lê dd/mm/aaaa", () => {
    expect(formatDateBR("2026-03-05")).toBe("05/03/2026");
    expect(formatDateBR(null)).toBe("—");
    expect(parseDateBR("05/03/2026")).toBe("2026-03-05");
    expect(parseDateBR("05032026")).toBe("2026-03-05");
    expect(parseDateBR("31/02/2026")).toBeNull();
    expect(parseDateBR("05/03")).toBeNull();
  });
  it("coloca as barras enquanto a pessoa digita", () => {
    expect(maskDateBR("0")).toBe("0");
    expect(maskDateBR("0503")).toBe("05/03");
    expect(maskDateBR("05032026999")).toBe("05/03/2026");
  });
  it("calcula o mês atual e o anterior, inclusive na virada do ano", () => {
    expect(monthRange(0, "2026-02-10")).toEqual({ startDate: "2026-02-01", endDate: "2026-02-28" });
    expect(monthRange(-1, "2026-01-15")).toEqual({ startDate: "2025-12-01", endDate: "2025-12-31" });
  });
});
