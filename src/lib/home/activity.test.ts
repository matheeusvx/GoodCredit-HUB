import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addAction, readActivity } from "./activity";

describe("contagem de ações", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("soma por dia, separa contas e descarta dias antigos", () => {
    addAction("a", new Date(2026, 6, 1, 9));
    addAction("a", new Date(2026, 11, 14, 9));
    addAction("a", new Date(2026, 11, 14, 23, 59));
    addAction("b", new Date(2026, 11, 14, 9));
    expect(readActivity("a")).toEqual({ "2026-12-14": 2 });
    expect(readActivity("b")).toEqual({ "2026-12-14": 1 });
    expect(readActivity(undefined)).toEqual({});
  });

  it("ignora conteúdo inválido", () => {
    store.set("goodcredit-hub:actions:a", '{"x":1,"2026-12-14":"9","2026-12-13":3}');
    expect(readActivity("a")).toEqual({ "2026-12-13": 3 });
    store.set("goodcredit-hub:actions:a", "{");
    expect(readActivity("a")).toEqual({});
  });
});
