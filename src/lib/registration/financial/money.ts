export function formatCentsBRL(valueCents: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valueCents / 100);
}

/**
 * Reads what a person types as money: "1.500,50", "1500,5", "1500.50", "1.500" or "R$ 1.500,00".
 * The last "," or "." followed by one or two digits is the decimal mark; every other separator groups thousands.
 */
export function parseBRLToCents(value: string): number {
  const cleaned = value.replace(/R\$/gi, "").replace(/\s/g, "").replace(/[^\d.,-]/g, "");
  if (!/\d/.test(cleaned)) return 0;
  const negative = cleaned.startsWith("-");
  const body = cleaned.replace(/-/g, "");
  const decimal = body.match(/[.,](\d{1,2})$/);
  const integerPart = (decimal ? body.slice(0, -decimal[0].length) : body).replace(/[.,]/g, "");
  const fraction = decimal ? decimal[1].padEnd(2, "0") : "00";
  const cents = Number(integerPart || "0") * 100 + Number(fraction);
  if (!Number.isFinite(cents)) return 0;
  return negative ? -cents : cents;
}

export function normalizeCents(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
}
