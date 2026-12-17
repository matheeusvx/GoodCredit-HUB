import { describe, expect, it } from "vitest";
import { parseBRLToCents } from "./money";

describe("valores digitados", () => {
  it.each([
    ["1.500,50", 150050],
    ["1500,50", 150050],
    ["1500,5", 150050],
    ["1500.50", 150050],
    ["1.500", 150000],
    ["1500", 150000],
    ["R$ 2.000,00", 200000],
    ["R$ 1.234.567,89", 123456789],
    ["0,99", 99],
    ["", 0],
    ["abc", 0]
  ])("lê %s como %i centavos", (text, cents) => {
    expect(parseBRLToCents(text)).toBe(cents);
  });
});
