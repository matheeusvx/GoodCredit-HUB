import { describe, expect, it } from "vitest";
import { AUTO_REFRESH_MS, shouldAutoRefresh } from "./autoRefresh";

describe("atualização automática", () => {
  it("respeita os cinco minutos e só lê com a aba visível", () => {
    expect(AUTO_REFRESH_MS).toBe(300_000);
    expect(shouldAutoRefresh(false, 0, 299_999)).toBe(false);
    expect(shouldAutoRefresh(false, 0, 300_000)).toBe(true);
    expect(shouldAutoRefresh(true, 0, 900_000)).toBe(false);
  });
});
