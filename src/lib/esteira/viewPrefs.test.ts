import { describe, expect, it } from "vitest";
import { DEFAULT_SHEET_COLUMNS, loadColumns, loadView, normalizeColumns, saveColumns, saveView } from "./viewPrefs";

function memory() {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
}

describe("preferências de visualização da Esteira", () => {
  it("começa na lista e lembra a escolha", () => {
    const store = memory();
    expect(loadView(store)).toBe("lista");
    saveView("kanban", store);
    expect(loadView(store)).toBe("kanban");
  });

  it("ignora valores inválidos salvos", () => {
    const store = memory();
    store.setItem("goodcredit.esteira.view", "grafico");
    expect(loadView(store)).toBe("lista");
    store.setItem("goodcredit.esteira.sheetColumns", "{quebrado");
    expect(loadColumns(store)).toEqual(DEFAULT_SHEET_COLUMNS);
  });

  it("mantém a ordem padrão das colunas e nunca fica vazia", () => {
    expect(normalizeColumns(["idle", "phone", "inexistente"])).toEqual(["phone", "idle"]);
    expect(normalizeColumns([])).toEqual(DEFAULT_SHEET_COLUMNS);
    const store = memory();
    saveColumns(["tags", "step"], store);
    expect(loadColumns(store)).toEqual(["step", "tags"]);
  });
});
