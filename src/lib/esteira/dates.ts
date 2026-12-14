/**
 * Datas civis de America/Sao_Paulo. Uma data AAAA-MM-DD nunca é convertida em instante UTC:
 * toda a aritmética usa o calendário puro, para não exibir o dia anterior no Brasil.
 */

export const ESTEIRA_TIME_ZONE = "America/Sao_Paulo";
const YMD = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function parts(ymd: string): [number, number, number] | null {
  const match = YMD.exec(ymd);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return [year, month, day];
}

export function isCivilDate(value: unknown): value is string {
  return typeof value === "string" && parts(value) !== null;
}

function toSerial(ymd: string): number {
  const p = parts(ymd);
  if (!p) throw new RangeError(`Data inválida: ${ymd}`);
  return Date.UTC(p[0], p[1] - 1, p[2]) / DAY_MS;
}

function fromSerial(serial: number): string {
  return new Date(serial * DAY_MS).toISOString().slice(0, 10);
}

/** Soma dias corridos a uma data civil. */
export function addDays(ymd: string, days: number): string {
  return fromSerial(toSerial(ymd) + days);
}

/** Diferença em dias corridos: positivo quando `to` é posterior a `from`. */
export function diffDays(from: string, to: string): number {
  return toSerial(to) - toSerial(from);
}

const civilFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: ESTEIRA_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/** Data civil em São Paulo de um instante (timestamp com fuso). */
export function civilDateOf(instant: string | Date): string | null {
  const date = typeof instant === "string" ? new Date(instant) : instant;
  if (Number.isNaN(date.getTime())) return null;
  return civilFormatter.format(date);
}

export function todayInSaoPaulo(now: Date = new Date()): string {
  return civilFormatter.format(now);
}

const dateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
const shortDateFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "2-digit" });
const weekdayFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });
const longFormatter = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "2-digit", month: "long" });

function civilAsUtc(ymd: string): Date {
  return new Date(toSerial(ymd) * DAY_MS);
}

/** 16/12/2026 */
export function formatCivilDate(ymd: string): string {
  return dateFormatter.format(civilAsUtc(ymd));
}

/** 16/12 */
export function formatCivilShort(ymd: string): string {
  return shortDateFormatter.format(civilAsUtc(ymd));
}

/** qua. */
export function formatWeekday(ymd: string): string {
  return weekdayFormatter.format(civilAsUtc(ymd)).replace(/\.$/, "") ;
}

/** quarta-feira, 16 de dezembro */
export function formatCivilLong(ymd: string): string {
  return longFormatter.format(civilAsUtc(ymd));
}

const instantFormatter = new Intl.DateTimeFormat("pt-BR", {
  timeZone: ESTEIRA_TIME_ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit"
});

/** 14/12/2026 às 09:32, no horário de Brasília. */
export function formatInstant(instant: string): string {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime())) return "Data inválida";
  return instantFormatter.format(date).replace(", ", " às ");
}

/** "Há 12 dias" a partir de uma quantidade de dias corridos. */
export function agoLabel(days: number): string {
  if (days <= 0) return "Hoje";
  if (days === 1) return "Ontem";
  return `Há ${days} dias`;
}

/** Dias corridos entre a data civil de um instante e hoje. */
export function daysSinceInstant(instant: string | null, today: string): number | null {
  if (!instant) return null;
  const civil = civilDateOf(instant);
  return civil ? diffDays(civil, today) : null;
}

export type DueTone = "overdue" | "today" | "upcoming" | "none";

export interface DueDescription {
  tone: DueTone;
  label: string;
  date: string | null;
}

/** Situação do próximo retorno em relação a hoje, com rótulo que não depende de cor. */
export function describeDue(nextContactOn: string | null, today: string): DueDescription {
  if (!nextContactOn) return { tone: "none", label: "Sem retorno marcado", date: null };
  const delta = diffDays(today, nextContactOn);
  if (delta < 0) {
    const late = -delta;
    return { tone: "overdue", label: late === 1 ? "Atrasado há 1 dia" : `Atrasado há ${late} dias`, date: nextContactOn };
  }
  if (delta === 0) return { tone: "today", label: "Hoje", date: nextContactOn };
  if (delta === 1) return { tone: "upcoming", label: "Amanhã", date: nextContactOn };
  return { tone: "upcoming", label: `Em ${delta} dias`, date: nextContactOn };
}

export function queueOfDate(nextContactOn: string | null, today: string): "overdue" | "today" | "upcoming" | "unscheduled" {
  if (!nextContactOn) return "unscheduled";
  const delta = diffDays(today, nextContactOn);
  return delta < 0 ? "overdue" : delta === 0 ? "today" : "upcoming";
}

export interface DateShortcut {
  key: "today" | "tomorrow" | "plus2" | "plus7";
  label: string;
  date: string;
}

/** Atalhos em dias corridos a partir do `today` do servidor, nunca da data do retorno anterior. */
export function dateShortcuts(today: string): DateShortcut[] {
  return [
    { key: "today", label: "Hoje", date: today },
    { key: "tomorrow", label: "Amanhã", date: addDays(today, 1) },
    { key: "plus2", label: "+2 dias", date: addDays(today, 2) },
    { key: "plus7", label: "+7 dias", date: addDays(today, 7) }
  ];
}

export function pluralize(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
