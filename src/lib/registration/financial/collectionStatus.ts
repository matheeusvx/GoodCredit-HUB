import type {
  RegistrationDerivedCollectionStatus,
  RegistrationFinancialCase,
  RegistrationFinancialMetrics
} from "../../../types/registrationFinancial";

export const DERIVED_COLLECTION_LABELS: Record<RegistrationDerivedCollectionStatus, string> = {
  TO_CHARGE: "A cobrar",
  PARTIAL: "Pagou parte",
  PAID: "Já pago",
  CHARGE_SENT: "Enviamos cobrança",
  DO_NOT_CHARGE: "Não cobrar"
};

/** The only collection choices a person makes by hand. Everything else comes from the money. */
export const MANUAL_COLLECTION_LABELS = {
  CHARGE_SENT: "Enviamos cobrança",
  DO_NOT_CHARGE: "Não cobrar"
} as const;

/**
 * Collection state from the money:
 * nothing left to receive and something received → "Já pago";
 * something left → "Enviamos cobrança" if marked, else "Pagou parte" or "A cobrar".
 * "Não cobrar" always wins. With nothing expected and nothing received there is no state (null).
 */
export function deriveCollectionStatus(
  financialCase: Pick<RegistrationFinancialCase, "collectionStatus">,
  metrics: Pick<RegistrationFinancialMetrics, "outstandingTotalCents" | "advisoryReceivedCents" | "costFundsReceivedCents">
): RegistrationDerivedCollectionStatus | null {
  if (financialCase.collectionStatus === "DO_NOT_CHARGE") return "DO_NOT_CHARGE";
  const received = metrics.advisoryReceivedCents + metrics.costFundsReceivedCents;
  if (metrics.outstandingTotalCents <= 0) return received > 0 ? "PAID" : null;
  if (financialCase.collectionStatus === "CHARGE_SENT") return "CHARGE_SENT";
  return received > 0 ? "PARTIAL" : "TO_CHARGE";
}

/** True when the case still has money to collect (dashboard "A cobrar"). */
export function needsCollection(status: RegistrationDerivedCollectionStatus | null): boolean {
  return status === "TO_CHARGE" || status === "PARTIAL" || status === "CHARGE_SENT";
}
