import type {
  RegistrationDerivedCollectionStatus,
  RegistrationFinancialCase,
  RegistrationFinancialMetrics
} from "../../../types/registrationFinancial";

export const DERIVED_COLLECTION_LABELS: Record<RegistrationDerivedCollectionStatus, string> = {
  TO_CHARGE: "A cobrar",
  PARTIAL: "Pagou parte",
  PAID: "Pago",
  CHARGE_SENT: "Enviamos cobrança",
  DO_NOT_CHARGE: "Não cobrar"
};

const MANUAL_COLLECTION_LABELS = {
  MANUAL_TO_CHARGE: DERIVED_COLLECTION_LABELS.TO_CHARGE,
  DO_NOT_CHARGE: DERIVED_COLLECTION_LABELS.DO_NOT_CHARGE,
  PAID: DERIVED_COLLECTION_LABELS.PAID,
  CHARGE_SENT: DERIVED_COLLECTION_LABELS.CHARGE_SENT
};

export type CollectionChoice = "AUTO" | keyof typeof MANUAL_COLLECTION_LABELS;

export function collectionChoices(
  status: RegistrationFinancialCase["collectionStatus"],
  metrics: RegistrationFinancialMetrics
) {
  const automatic = deriveCollectionStatus({ collectionStatus: null }, metrics);
  const label = automatic ? DERIVED_COLLECTION_LABELS[automatic] : "nada a cobrar";
  const value: CollectionChoice = status === "MANUAL_TO_CHARGE" || status === "PAID" ||
    status === "DO_NOT_CHARGE" || status === "CHARGE_SENT" ? status : "AUTO";
  return { value, options: { AUTO: "Automática: " + label, ...MANUAL_COLLECTION_LABELS } };
}

// Legacy TO_CHARGE and ALREADY_PAID continue to follow actual receipts.
export function deriveCollectionStatus(
  financialCase: Pick<RegistrationFinancialCase, "collectionStatus">,
  metrics: Pick<RegistrationFinancialMetrics, "outstandingTotalCents" | "advisoryReceivedCents" | "costFundsReceivedCents">
): RegistrationDerivedCollectionStatus | null {
  if (financialCase.collectionStatus === "MANUAL_TO_CHARGE") return "TO_CHARGE";
  if (financialCase.collectionStatus === "PAID") return "PAID";
  if (financialCase.collectionStatus === "DO_NOT_CHARGE") return "DO_NOT_CHARGE";
  const received = metrics.advisoryReceivedCents + metrics.costFundsReceivedCents;
  if (metrics.outstandingTotalCents <= 0) return received > 0 ? "PAID" : null;
  if (financialCase.collectionStatus === "CHARGE_SENT") return "CHARGE_SENT";
  return received > 0 ? "PARTIAL" : "TO_CHARGE";
}

/** True when the case is marked for collection (dashboard "A cobrar"). */
export function needsCollection(status: RegistrationDerivedCollectionStatus | null): boolean {
  return status === "TO_CHARGE" || status === "PARTIAL" || status === "CHARGE_SENT";
}
