import type { RegistrationFinancialCase, RegistrationFinancialMetrics } from "../../../types/registrationFinancial";

export interface ReceiptSuggestion { advisory: number; costs: number }

/**
 * What is still to be received, split between advisory fee and cost funds.
 * It only fills the "Registrar recebimento" window: the person confirms or changes it.
 * advisory + costs always equals metrics.outstandingTotalCents.
 */
export function suggestReceipt(
  financialCase: Pick<RegistrationFinancialCase, "operationMode" | "agreedTotalCents">,
  metrics: Pick<RegistrationFinancialMetrics, "advisoryPendingCents" | "outstandingTotalCents">
): ReceiptSuggestion {
  const outstanding = metrics.outstandingTotalCents;
  if (outstanding <= 0) return { advisory: 0, costs: 0 };
  if (financialCase.operationMode === "ADVISORY_ONLY") return { advisory: outstanding, costs: 0 };
  const advisory = Math.min(metrics.advisoryPendingCents, outstanding);
  return { advisory, costs: outstanding - advisory };
}
