import type { RegistrationFinancialCase } from "../../../types/registrationFinancial";
import { todayInSaoPaulo } from "./dates";

/** Count calendar months with service, including both endpoints, in São Paulo. */
export function serviceMonths(
  item: Pick<RegistrationFinancialCase, "openedAt" | "financialFinalizedAt" | "archivedAt">,
  today = todayInSaoPaulo()
): number {
  const end = item.financialFinalizedAt || item.archivedAt;
  const last = end ? todayInSaoPaulo(new Date(end)) : today;
  if (!item.openedAt || item.openedAt > last) return 0;
  const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7));
  return monthIndex(last) - monthIndex(item.openedAt) + 1;
}

export function monthlyAverage(cents: number | null, months: number): number | null {
  if (cents == null || !months) return null;
  return Math.sign(cents) * Math.round(Math.abs(cents) / months);
}
