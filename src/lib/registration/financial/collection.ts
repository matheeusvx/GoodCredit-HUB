import type { RegistrationFinancialCaseInput, RegistrationFinancialMetrics } from "../../../types/registrationFinancial";

export function collectionReceipt(input: RegistrationFinancialCaseInput, metrics: RegistrationFinancialMetrics) {
  if (input.collectionStatus !== "ALREADY_PAID") return null;
  const full = input.paymentStatus === "FULL_PAYMENT" && input.operationMode !== "ADVISORY_ONLY";
  const itbi = ["PAID_BY_CLIENT", "EXEMPT", "NOT_APPLICABLE"].includes(input.itbiPaymentStatus ?? "") ? 0 : input.itbiAmountCents;
  const registry = ["PAID_BY_CLIENT", "NOT_APPLICABLE"].includes(input.registryCostsPaymentStatus ?? "") ? 0 : input.registryCostsCents;
  const agreed = input.agreedTotalCents ?? 0;
  const remaining = Math.max(0, agreed - metrics.advisoryReceivedCents - metrics.costFundsReceivedCents);
  const feeDue = Math.max(0, input.advisoryFeeExpectedCents - metrics.advisoryReceivedCents);
  const advisory = agreed ? Math.min(remaining, input.operationMode === "ADVISORY_ONLY" ? remaining : feeDue) : feeDue;
  const costs = agreed ? remaining - advisory : full ? Math.max(0, itbi + registry - metrics.costFundsReceivedCents) : 0;
  if (!advisory && !costs) return null;
  return {
    advisory, costs, previousAdvisory: metrics.advisoryReceivedCents, previousCosts: metrics.costFundsReceivedCents,
    date: new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date()), bank: ""
  };
}

export type CollectionReceipt = ReturnType<typeof collectionReceipt>;
