const SAO_PAULO_DAY = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" });

/** Today's date (YYYY-MM-DD) where the team works. UTC would turn 21h into tomorrow. */
export function todayInSaoPaulo(now: Date = new Date()): string {
  return SAO_PAULO_DAY.format(now);
}

/** YYYY-MM-DD → dd/mm/aaaa. Empty or invalid input gives "—". */
export function formatDateBR(value: string | null | undefined): string {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "—";
}

/** dd/mm/aaaa (or ddmmaaaa) → YYYY-MM-DD, or null when it is not a real date. */
export function parseDateBR(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (digits.length !== 8) return null;
  const day = Number(digits.slice(0, 2));
  const month = Number(digits.slice(2, 4));
  const year = Number(digits.slice(4, 8));
  const date = new Date(Date.UTC(year, month - 1, day));
  if (year < 1900 || date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
}

/** Keeps only digits and inserts the slashes as the user types. */
export function maskDateBR(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** First and last day (YYYY-MM-DD) of the month `offset` months from today in São Paulo. */
export function monthRange(offset = 0, today = todayInSaoPaulo()): { startDate: string; endDate: string } {
  const [year, month] = today.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + offset, 1));
  const last = new Date(Date.UTC(year, month + offset, 0));
  const iso = (date: Date) => date.toISOString().slice(0, 10);
  return { startDate: iso(first), endDate: iso(last) };
}
