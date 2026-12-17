import type { RegistrationFinancialCaseWithMetrics } from "../../../types/registrationFinancial";

// Old control numbers were assigned separately for each author.
export function duplicateCaseLabels(records: RegistrationFinancialCaseWithMetrics[]) {
  const seen = new Set<number>();
  const repeated = new Set<number>();
  for (const { financialCase: { controlNumber } } of records) {
    if (controlNumber == null) continue;
    if (seen.has(controlNumber)) repeated.add(controlNumber);
    seen.add(controlNumber);
  }
  const labels = new Map<string, string>();
  for (const { financialCase: { id, controlNumber } } of records) {
    if (controlNumber != null && repeated.has(controlNumber)) labels.set(id, " · ID " + id.slice(0, 8));
  }
  return labels;
}
